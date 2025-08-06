// Timesheet management backend for Google Apps Script
const TIMESHEET_SHEET_ID = "1B2M8uG13H1j8HdTyaVZFN-oeeLxN145IlZctOy7ehSs"; // Timesheet sheet ID
const PROJECTS_SHEET_ID = "1WGvnJUF5n1ZoKHk5y8DzztYSuKhuNJBb-mquGwiRZ1w"; // Projects sheet ID

function doGet(e) {
  try {
    const action = e.parameter.action;
    
    if (action === 'getTimesheet') {
      return doGetTimesheet(e);
    } else if (action === 'getProjects') {
      return doGetProjects(e);
    } else if (action === 'getEmployeeTimesheet') {
      return doGetEmployeeTimesheet(e);
    }
    
    throw new Error("Invalid action parameter");
    
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ error: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    const action = body.action;
    
    if (action === 'updateTimesheet') {
      return doUpdateTimesheet(body);
    }
    
    throw new Error("Invalid action parameter");
    
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ error: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

// Function to fetch entire timesheet data
function doGetTimesheet(e) {
  try {
    const sheet = SpreadsheetApp.openById(TIMESHEET_SHEET_ID).getSheetByName("Timesheet");
    const values = sheet.getDataRange().getValues();
    
    if (values.length === 0) {
      throw new Error("No data found in timesheet");
    }
    
    const headers = values[0]; // First row contains headers [EMP_ID, Date1, Date2, ...]
    const rows = values.slice(1); // Data rows
    
    const timesheetData = [];
    
    rows.forEach(row => {
      const employeeData = {
        EMP_ID: row[0], // First column is EMP_ID
        timesheet: {}
      };
      
      // Process each date column (starting from index 1)
      for (let i = 1; i < headers.length; i++) {
        const dateHeader = headers[i];
        const cellValue = row[i];
        
        // Parse JSON array data or set empty array if no data
        try {
          employeeData.timesheet[dateHeader] = cellValue ? JSON.parse(cellValue) : [];
        } catch (parseError) {
          // If parsing fails, treat as empty array
          employeeData.timesheet[dateHeader] = [];
        }
      }
      
      timesheetData.push(employeeData);
    });
    
    return ContentService
      .createTextOutput(JSON.stringify({
        status: "success",
        data: timesheetData,
        headers: headers
      }))
      .setMimeType(ContentService.MimeType.JSON);
      
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ error: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

// Function to fetch timesheet data for a specific employee
function doGetEmployeeTimesheet(e) {
  try {
    const empId = e.parameter.empId;
    if (!empId) throw new Error("Employee ID is required");
    
    const sheet = SpreadsheetApp.openById(TIMESHEET_SHEET_ID).getSheetByName("Timesheet");
    const values = sheet.getDataRange().getValues();
    
    if (values.length === 0) {
      throw new Error("No data found in timesheet");
    }
    
    const headers = values[0];
    const rows = values.slice(1);
    
    // Find the employee row
    const employeeRow = rows.find(row => String(row[0]) === String(empId));
    if (!employeeRow) {
      throw new Error(`Employee with ID ${empId} not found`);
    }
    
    const employeeData = {
      EMP_ID: employeeRow[0],
      timesheet: {}
    };
    
    // Process each date column
    for (let i = 1; i < headers.length; i++) {
      const dateHeader = headers[i];
      const cellValue = employeeRow[i];
      
      try {
        employeeData.timesheet[dateHeader] = cellValue ? JSON.parse(cellValue) : [];
      } catch (parseError) {
        employeeData.timesheet[dateHeader] = [];
      }
    }
    
    return ContentService
      .createTextOutput(JSON.stringify({
        status: "success",
        data: employeeData
      }))
      .setMimeType(ContentService.MimeType.JSON);
      
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ error: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

// Function to fetch projects and clients data
function doGetProjects(e) {
  try {
    const sheet = SpreadsheetApp.openById(PROJECTS_SHEET_ID).getSheetByName("Projects");
    const values = sheet.getDataRange().getValues();
    
    if (values.length === 0) {
      throw new Error("No projects data found");
    }
    
    const headers = values[0];
    const rows = values.slice(1);
    
    const projects = [];
    
    rows.forEach(row => {
      const project = {};
      headers.forEach((header, index) => {
        project[header] = row[index];
      });
      projects.push(project);
    });
    
    return ContentService
      .createTextOutput(JSON.stringify({
        status: "success",
        data: projects,
        headers: headers
      }))
      .setMimeType(ContentService.MimeType.JSON);
      
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ error: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

// Function to update timesheet data
function doUpdateTimesheet(body) {
  try {
    const { empId, date, timesheetData } = body;
    
    if (!empId || !date || !timesheetData) {
      throw new Error("Employee ID, date, and timesheet data are required");
    }
    
    const sheet = SpreadsheetApp.openById(TIMESHEET_SHEET_ID).getSheetByName("Timesheet");
    const values = sheet.getDataRange().getValues();
    const headers = values[0];
    
    // Find employee row
    const rowIndex = values.findIndex(row => String(row[0]) === String(empId));
    if (rowIndex === -1) {
      throw new Error(`Employee with ID ${empId} not found`);
    }
    
    // Find date column
    const colIndex = headers.findIndex(header => header === date);
    if (colIndex === -1) {
      throw new Error(`Date column ${date} not found`);
    }
    
    // Update the cell with JSON data
    const jsonString = JSON.stringify(timesheetData);
    sheet.getRange(rowIndex + 1, colIndex + 1).setValue(jsonString);
    
    return ContentService
      .createTextOutput(JSON.stringify({
        status: "success",
        message: "Timesheet updated successfully"
      }))
      .setMimeType(ContentService.MimeType.JSON);
      
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ error: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

// Checkout reminder functions
function setupCheckoutReminderTrigger() {
  // Delete existing triggers first
  ScriptApp.getProjectTriggers().forEach(trigger => {
    if (trigger.getHandlerFunction() === 'checkForUnfinishedTasks') {
      ScriptApp.deleteTrigger(trigger);
    }
  });
  
  // Create a new trigger that runs every hour
  ScriptApp.newTrigger('checkForUnfinishedTasks')
    .timeBased()
    .everyHours(1)
    .create();
    
  Logger.log('Checkout reminder trigger has been set up successfully');
}

function checkForUnfinishedTasks() {
  const now = new Date();
  const hour = now.getHours();
  
  // Only check at 21:00 (9 PM)
  if (hour !== 21) {
    return;
  }
  
  try {
    const sheet = SpreadsheetApp.openById(TIMESHEET_SHEET_ID).getSheetByName("Timesheet");
    const values = sheet.getDataRange().getValues();
    
    if (values.length === 0) {
      Logger.log('No timesheet data found');
      return;
    }
    
    const headers = values[0];
    const rows = values.slice(1);
    const today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
    
    // Find today's date column
    const todayColIndex = headers.findIndex(header => header === today);
    if (todayColIndex === -1) {
      Logger.log(`Today's date column (${today}) not found in timesheet`);
      return;
    }
    
    const usersWithUnfinishedTasks = [];
    
    // Check each employee's timesheet for unfinished tasks
    rows.forEach((row, index) => {
      const empId = row[0];
      const todayData = row[todayColIndex];
      
      if (!todayData) return; // No data for today
      
      try {
        const timesheetEntries = JSON.parse(todayData);
        
        // Check if there are any entries without end time
        const hasUnfinishedTask = timesheetEntries.some(entry => 
          entry && (!entry.end || entry.end === '' || entry.end === null)
        );
        
        if (hasUnfinishedTask) {
          // Get employee email from the employee data (assuming it's stored elsewhere)
          // For now, we'll use empId to construct email or get from another source
          usersWithUnfinishedTasks.push({
            empId: empId,
            email: getEmployeeEmail(empId) // Helper function to get email
          });
        }
      } catch (parseError) {
        Logger.log(`Error parsing timesheet data for employee ${empId}: ${parseError.message}`);
      }
    });
    
    // Send reminder emails
    usersWithUnfinishedTasks.forEach(user => {
      if (user.email) {
        sendCheckoutReminderEmail(user.email, user.empId);
      }
    });
    
    Logger.log(`Checked ${rows.length} employees, sent reminders to ${usersWithUnfinishedTasks.length} users`);
    
  } catch (error) {
    Logger.log(`Error in checkForUnfinishedTasks: ${error.message}`);
  }
}

function getEmployeeEmail(empId) {
  try {
    const sheet = SpreadsheetApp.openById("1WGvnJUF5n1ZoKHk5y8DzztYSuKhuNJBb-mquGwiRZ1w").getSheetByName("Employee");
    const values = sheet.getDataRange().getValues();
    
    if (values.length === 0) {
      Logger.log('No employee data found');
      return null;
    }
    
    const headers = values[0];
    const rows = values.slice(1);
    
    // Find the EMAIL column index
    const emailColIndex = headers.findIndex(header => header.toUpperCase() === 'EMAIL');
    if (emailColIndex === -1) {
      Logger.log('EMAIL column not found in Employee sheet headers');
      return null;
    }
    
    // Find the employee row by empId (assuming EMP_ID is in first column)
    const employeeRow = rows.find(row => String(row[0]) === String(empId));
    if (!employeeRow) {
      Logger.log(`Employee with ID ${empId} not found in Employee sheet`);
      return null;
    }
    
    const email = employeeRow[emailColIndex];
    Logger.log(`Found email for employee ${empId}: ${email}`);
    return email || null;
    
  } catch (error) {
    Logger.log(`Error getting email for employee ${empId}: ${error.message}`);
    return null;
  }
}

function sendCheckoutReminderEmail(email, empId) {
  const subject = 'Timesheet Reminder: Please Check Out';
  const currentTime = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'MMMM dd, yyyy HH:mm:ss');
  
  const body = `
Dear Employee (${empId}),

This is a reminder that you have checked in today but have not checked out yet.

Current time: ${currentTime}

Please log into the timesheet system and check out to complete your work day.

If you have already finished your work, please update your timesheet accordingly.

Best regards,
EPICAL LAYOUTS PRIVATE LIMITED

---
This is an automated message from the Timesheet Management System.
  `;
  
  try {
    MailApp.sendEmail(email, subject, body);
    Logger.log(`Checkout reminder sent to: ${email} (${empId})`);
  } catch (error) {
    Logger.log(`Failed to send email to ${email} (${empId}): ${error.message}`);
  }
}

// Test functions for debugging
function testGetTimesheet() {
  const mockEvent = {
    parameter: {
      action: "getTimesheet"
    }
  };
  
  const response = doGet(mockEvent);
  Logger.log(response.getContent());
}

function testGetEmployeeTimesheet() {
  const mockEvent = {
    parameter: {
      action: "getEmployeeTimesheet",
      empId: "ELP2015" // Replace with actual employee ID
    }
  };
  
  const response = doGet(mockEvent);
  Logger.log(response.getContent());
}

function testGetProjects() {
  const mockEvent = {
    parameter: {
      action: "getProjects"
    }
  };
  
  const response = doGet(mockEvent);
  Logger.log(response.getContent());
}

function testUpdateTimesheet() {
  const mockBody = {
    action: "updateTimesheet",
    empId: "ELP2015",
    date: "2025-01-01",
    timesheetData: [
      {
        project: "Project A",
        client: "Client X",
        task: "Development",
        hours: 8,
        description: "Working on frontend"
      }
    ]
  };
  
  const response = doUpdateTimesheet(mockBody);
  Logger.log(response.getContent());
}

// Test function for checkout reminder system
function testCheckoutReminder() {
  Logger.log('Testing checkout reminder system...');
  checkForUnfinishedTasks();
}

// Manual setup function - run this once to initialize the checkout reminder system
function initializeCheckoutReminderSystem() {
  Logger.log('Initializing checkout reminder system...');
  setupCheckoutReminderTrigger();
  Logger.log('Checkout reminder system initialized successfully!');
  Logger.log('The system will now check every hour at 21:00 for users who have not checked out.');
}
