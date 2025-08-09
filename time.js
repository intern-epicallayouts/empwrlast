// Final Updated Google Apps Script Code with Employee ID Priority

// Use a file-level variable for testing mode (Apps Script does not support 'global')
var testingMode = false;

function doGet(e) {
  try {
    Logger.log('=== DOGET START ===');
    Logger.log('Request parameters: ' + JSON.stringify(e.parameter));
    
    var email = e.parameter.email;
    var password = e.parameter.password;
    var spreadsheetId = e.parameter.spreadsheetId;
    var action = e.parameter.action;
    
    Logger.log('Extracted parameters: email=' + email + ', action=' + action + ', spreadsheetId=' + spreadsheetId);
    
    // Handle getAllEmployees action (for AdminPanel)
    if (action === 'getAllEmployees') {
      Logger.log('getAllEmployees action requested');
      try {
        var employees = getAllEmployees(spreadsheetId);
        Logger.log('getAllEmployees returned: ' + employees.length + ' employees');
        return ContentService.createTextOutput(JSON.stringify(employees))
          .setMimeType(ContentService.MimeType.JSON);
      } catch (getAllError) {
        Logger.log('Error in getAllEmployees: ' + getAllError.toString());
        return ContentService.createTextOutput(JSON.stringify({
          error: "Failed to get employees: " + getAllError.toString(),
          employees: []
        })).setMimeType(ContentService.MimeType.JSON);
      }
    }
    
    // Handle regular employee authentication (for individual login)
    if (!email || !password) {
      Logger.log('Missing email or password for regular authentication');
      return ContentService.createTextOutput(JSON.stringify({
        error: "Missing email or password parameter",
        current: [],
        leave_summary: { error: "Missing parameters" }
      })).setMimeType(ContentService.MimeType.JSON);
    }
    
    var result = getEmployeeByEmail(email, password, spreadsheetId);
    Logger.log('getEmployeeByEmail result: ' + JSON.stringify(result));
    return ContentService.createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    Logger.log('Error in doGet: ' + error.toString());
    Logger.log('Error stack: ' + error.stack);
    return ContentService.createTextOutput(JSON.stringify({
      error: "Server error: " + error.toString(),
      current: [],
      leave_summary: { error: "Server error" }
    })).setMimeType(ContentService.MimeType.JSON);
  } finally {
    Logger.log('=== DOGET END ===');
  }
}

const SPREADSHEET_ID = "1WGvnJUF5n1ZoKHk5y8DzztYSuKhuNJBb-mquGwiRZ1w";
const SECONDARY_SPREADSHEET_ID = "1B2M8uG13H1j8HdTyaVZFN-oeeLxN145IlZctOy7ehSs";

function getAllEmployees(spreadsheetId) {
  try {
    Logger.log('=== getAllEmployees START ===');
    // Use provided spreadsheetId or fall back to default
    const sheetId = spreadsheetId || SPREADSHEET_ID;
    Logger.log('Using spreadsheet ID: ' + sheetId);
    
    const sheet = SpreadsheetApp.openById(sheetId).getSheetByName('Employee');
    if (!sheet) {
      Logger.log("Sheet 'Employee' not found");
      return [];
    }

    const data = sheet.getDataRange().getValues();
    if (data.length < 2) {
      Logger.log("No employee data found");
      return [];
    }

    const headers = data[0].map(h => (h || '').toString().trim());
    Logger.log('Headers: ' + JSON.stringify(headers));

    const employees = data.slice(1)
      .filter(row => row.some(cell => cell !== ""))  // filter out completely empty rows
      .map(row => {
        let obj = {};
        headers.forEach((h, i) => obj[h] = row[i]);
        return obj;
      });
    
    Logger.log('Total employees found: ' + employees.length);
    if (employees.length > 0) {
      Logger.log('First employee structure: ' + JSON.stringify(employees[0]));
    }
    Logger.log('=== getAllEmployees END ===');
    return employees;
  } catch (error) {
    Logger.log('Error in getAllEmployees: ' + error.toString());
    Logger.log('Error stack: ' + error.stack);
    return [];
  }
}

function getEmployeeByEmail(email, password, spreadsheetId) {
  try {
    Logger.log('=== getEmployeeByEmail START ===');
    Logger.log('Email: ' + email + ', Password type: ' + (password === 'google_auth' ? 'google_auth' : 'regular'));
    
    if (!email) {
      Logger.log("No email provided");
      return { current: [], leave_summary: { error: "No email provided" } };
    }

    const employees = getAllEmployees(spreadsheetId);
    Logger.log('Retrieved ' + employees.length + ' employees for authentication');
    
    // Handle Google Auth case
    if (password === 'google_auth') {
      const current = employees.filter(emp => 
        (emp.EMAIL || '').toLowerCase().trim() === email.toLowerCase().trim()
      );
      
      if (current.length > 0) {
        const leave_summary = getLeaveSummary(current[0].EMP_ID);
        Logger.log('Google auth found employee: ' + current[0].EMP_ID);
        return { current, leave_summary };
      } else {
        Logger.log('Google auth - no employee found for email: ' + email);
        return { current: [], leave_summary: { error: "Employee not found" } };
      }
    }
    
    // Handle regular email/password authentication
    const current = employees.filter(emp => 
      (emp.EMAIL || '').toLowerCase().trim() === email.toLowerCase().trim() &&
      (emp.PASSWORD || '').toString() === password.toString()
    );

    if (current.length > 0) {
      const leave_summary = getLeaveSummary(current[0].EMP_ID);
      Logger.log('Password auth found employee: ' + current[0].EMP_ID);
      return { current, leave_summary };
    } else {
      Logger.log('Password auth - no employee found or wrong password for email: ' + email);
      return { current: [], leave_summary: { error: "Invalid credentials" } };
    }
  } catch (error) {
    Logger.log('Error in getEmployeeByEmail: ' + error.toString());
    Logger.log('Error stack: ' + error.stack);
    return { current: [], leave_summary: { error: "Server error: " + error.toString() } };
  } finally {
    Logger.log('=== getEmployeeByEmail END ===');
  }
}

function getLeaveSummary(empId) {
  try {
    if (!empId) {
      return { error: "No employee ID provided" };
    }
    
    return {
      balance: 20,
      used: 5,
      pending: 2,
      available: 13
    };
  } catch (error) {
    Logger.log('Error in getLeaveSummary: ' + error.toString());
    return { error: "Failed to load leave summary" };
  }
}

function doPost(e) {
  try {
    Logger.log('=== DOPOST START ===');
    Logger.log('Raw e object: ' + JSON.stringify(e));
    Logger.log('e.parameter: ' + JSON.stringify(e.parameter));
    Logger.log('e.postData: ' + JSON.stringify(e.postData));
    
    // Handle both JSON and form POST data
    let data = {};
    
    if (e.postData && e.postData.contents) {
      try {
        // Try to parse as JSON
        data = JSON.parse(e.postData.contents);
        Logger.log('Parsed POST data as JSON: ' + JSON.stringify(data));
      } catch (jsonError) {
        Logger.log('JSON parsing failed, using form parameters');
        // If JSON parsing fails, treat as form data
        const params = e.parameter || {};
        data = params;
        Logger.log('Using form parameters: ' + JSON.stringify(data));
      }
    } else {
      // Use parameters directly
      data = e.parameter || {};
      Logger.log('Using direct parameters: ' + JSON.stringify(data));
    }

    Logger.log('Final processed data: ' + JSON.stringify(data));
    
    const action = data.action;
    const spreadsheetId = data.spreadsheetId; // Get spreadsheetId from request data
    
    if (!action) {
      Logger.log('No action specified in request');
      return ContentService.createTextOutput(JSON.stringify({ error: 'No action specified' }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    Logger.log('Processing action: ' + action);

    if (action === 'checkin') {
      Logger.log('Calling handleCheckIn with:', { email: data.email, empId: data.empId, project: data.project, task: data.task, start: data.start, spreadsheetId: spreadsheetId });
      const result = handleCheckIn(data.email, data.empId, data.project, data.task, data.start, spreadsheetId);
      Logger.log('CheckIn result: ' + JSON.stringify(result));
      return ContentService.createTextOutput(JSON.stringify(result))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (action === 'checkout') {
      Logger.log('Calling handleCheckOut with:', { email: data.email, empId: data.empId, end: data.end, updatedTask: data.updatedTask, spreadsheetId: spreadsheetId });
      const result = handleCheckOut(data.email, data.empId, data.end, data.updatedTask, spreadsheetId);
      Logger.log('CheckOut result: ' + JSON.stringify(result));
      return ContentService.createTextOutput(JSON.stringify(result))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (action === 'addEntry') {
      Logger.log('Calling handleAddEntry with:', { email: data.email, empId: data.empId, project: data.project, task: data.task, start: data.start, end: data.end, spreadsheetId: spreadsheetId });
      const result = handleAddEntry(data.email, data.empId, data.project, data.task, data.start, data.end, spreadsheetId);
      Logger.log('AddEntry result: ' + JSON.stringify(result));
      return ContentService.createTextOutput(JSON.stringify(result))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (action === 'getLogs') {
      Logger.log('Calling getEmployeeTimesheetLogs with:', { email: data.email, empId: data.empId, spreadsheetId: spreadsheetId });
      const result = getEmployeeTimesheetLogs(data.email, data.empId, spreadsheetId);
      Logger.log('GetLogs result: ' + JSON.stringify(result));
      return ContentService.createTextOutput(JSON.stringify(result))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (action === 'cleanup') {
      Logger.log('Calling cleanupDuplicateDateColumns with:', { spreadsheetId: spreadsheetId });
      const result = cleanupDuplicateDateColumns(spreadsheetId);
      Logger.log('Cleanup result: ' + JSON.stringify(result));
      return ContentService.createTextOutput(JSON.stringify(result))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (action === 'test') {
      Logger.log('Calling testGetLogs with:', { spreadsheetId: spreadsheetId });
      const result = testGetLogs(spreadsheetId);
      Logger.log('Test result: ' + JSON.stringify(result));
      return ContentService.createTextOutput(JSON.stringify(result))
        .setMimeType(ContentService.MimeType.JSON);
    }

    Logger.log('Unknown action: ' + action);
    return ContentService.createTextOutput(JSON.stringify({ error: 'Unknown action' }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    Logger.log('doPost error: ' + error.toString());
    Logger.log('Error stack: ' + error.stack);
    return ContentService.createTextOutput(JSON.stringify({ error: error.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    Logger.log('=== DOPOST END ===');
  }
}

function ensureTodayColumn(sheetId) {
  const spreadsheet = SpreadsheetApp.openById(sheetId);
  const sheet = spreadsheet.getSheetByName("Timesheet") || spreadsheet.getSheets()[0];
  const today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  
  Logger.log(`=== COLUMN CHECK START ===`);
  Logger.log(`Looking for today's date: ${today}`);
  
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000); // Wait up to 10 seconds for lock
    
    const maxCols = sheet.getMaxColumns();
  lock.waitLock(5000);
  try {
    Logger.log("=== CHECK-IN START ===");
    Logger.log(`Email: ${email}, EmpId: ${empId}, Project: ${project}, Task: ${task}, Start: ${start}, SpreadsheetId: ${spreadsheetId}`);
    const sheetId = spreadsheetId || SPREADSHEET_ID;
    const spreadsheet = SpreadsheetApp.openById(sheetId);
    let sheet = spreadsheet.getSheetByName('Timesheet');
    if (!sheet) {
      sheet = spreadsheet.insertSheet('Timesheet');
    }
    const todayCol = ensureTodayColumn(sheetId);
    if (!todayCol) {
      return { error: "Today's date not found" };
    }
    // Find the next empty row in today's column (skip header)
    const nextRow = getNextEmptyRowInColumn(sheet, todayCol);
    const checkinData = `${project}|${task}|${start}|`;
    cell.setValue(checkinData);
    for (const employee of employees) {
      const empId = employee.EMP_ID;
      const empEmail = employee.EMAIL || '';
      const empName = employee.EMP_NAME || employee.NAME || employee.FIRST_NAME || empId;
      if (!empId) continue;

      // Get employee's individual timesheet if available
      let sheet = null;
      if (employee.SHEETID) {
        try {
          sheet = SpreadsheetApp.openById(employee.SHEETID).getSheetByName('Timesheet');
        } catch (e) {
          Logger.log('Could not open individual sheet for empId ' + empId + ': ' + e.toString());
        }
      }
      if (!sheet) {
        sheet = getEmployeeTimesheetSheet(empId);
      }
      if (!sheet) {
        Logger.log('Timesheet not found for employee ' + empId);
        continue;
      }

      // Also get the common timesheet sheet in the main spreadsheet
      let commonSheet = null;
      try {
        commonSheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('Timesheet');
      } catch (e) {
        Logger.log('Could not open common Timesheet sheet: ' + e.toString());
      }

      const data = sheet.getDataRange().getValues();
      if (!data || data.length < 1) continue;

      // Find yesterday's column
      const headers = data[0];
      let yesterdayColIndex = -1;
      for (let i = 0; i < headers.length; i++) {
        let normalizedDate = '';
        if (headers[i] instanceof Date) {
          normalizedDate = Utilities.formatDate(headers[i], Session.getScriptTimeZone(), 'yyyy-MM-dd');
        } else if (headers[i]) {
          normalizedDate = headers[i].toString().trim();
        }
        if (normalizedDate === yesterdayISO) {
          yesterdayColIndex = i;
          break;
        }
      }
      if (yesterdayColIndex === -1) continue;

      // Loop through rows to find active tasks
      for (let row = 1; row < data.length; row++) {
        const cellValue = data[row][yesterdayColIndex];
        if (cellValue && typeof cellValue === 'string' && cellValue.trim() !== '') {
          const parts = cellValue.split('|');
          if (parts.length === 4 && parts[3] === '') {
            // Still checked in
            const project = parts[0];
            const originalTask = parts[1];
            const startTime = parts[2];
            const autoCheckoutTime = "23:59:59";
            const updatedTask = originalTask + " (Auto-checkout at midnight)";
            const updatedData = `${project}|${updatedTask}|${startTime}|${autoCheckoutTime}`;

            // Update cell in timesheet itself
            sheet.getRange(row + 1, yesterdayColIndex + 1).setValue(updatedData);
            Logger.log(`Auto-checkout performed for ${empId} on row ${row + 1}`);

            // Also update the common Timesheet sheet if available
            if (commonSheet) {
              try {
                const commonData = commonSheet.getDataRange().getValues();
                const commonHeaders = commonData[0];
                let commonColIndex = -1;
                for (let i = 0; i < commonHeaders.length; i++) {
                  let normalizedDate = '';
                  if (commonHeaders[i] instanceof Date) {
                    normalizedDate = Utilities.formatDate(commonHeaders[i], Session.getScriptTimeZone(), 'yyyy-MM-dd');
                  } else if (commonHeaders[i]) {
                    normalizedDate = commonHeaders[i].toString().trim();
                  }
                  if (normalizedDate === yesterdayISO) {
                    commonColIndex = i;
                    break;
                  }
                }
                if (commonColIndex !== -1 && row < commonData.length) {
                  commonSheet.getRange(row + 1, commonColIndex + 1).setValue(updatedData);
                  Logger.log(`Updated common Timesheet for ${empId} row ${row + 1}`);
                }
              } catch (e) {
                Logger.log('Error updating common Timesheet: ' + e.toString());
              }
            }

            // Send notification email if available
            if (empEmail) {
              try {
                const subject = 'Auto-Checkout Notification - Timesheet';
                const emailBody = `
    }
    
    const today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
    Logger.log(`Today's date: ${today}`);
    
    // Get all data from the sheet
    const data = sheet.getDataRange().getValues();
    const headers = data.length > 0 ? data[0] : [];
    
    Logger.log(`Current headers: ${JSON.stringify(headers)}`);
    
    // Find or create the date column
    let dateColumnIndex = -1;
    for (let i = 1; i < headers.length; i++) { // Start from column 1 (skip EMP_ID column)
      const headerValue = headers[i];
      let normalizedDate = '';
      if (headerValue instanceof Date) {
        normalizedDate = Utilities.formatDate(headerValue, Session.getScriptTimeZone(), 'yyyy-MM-dd');
                MailApp.sendEmail(empEmail, subject, emailBody);
                Logger.log(`Auto-checkout notification sent to ${empName} (${empEmail})`);
              } catch (emailError) {
                Logger.log(`Failed to send auto-checkout email to ${empEmail}: ${emailError.toString()}`);
              }
            }

            // Track result
            autoCheckoutsPerformed++;
            autoCheckoutResults.push({
              empId,
              empName,
              empEmail,
              project,
              originalTask,
              startTime,
              checkoutTime: autoCheckoutTime,
              updatedTask,
              row: row + 1,
              column: yesterdayColIndex + 1
            });
          }
        }
      }
    }
      } else if (headerValue) {
        normalizedDate = headerValue.toString().trim();
      }
      
      if (normalizedDate === today) {
        dateColumnIndex = i;
        Logger.log(`Found today's date column at index ${i + 1}`);
        break;
      }
    }
    
    // If date column doesn't exist, create it
    if (dateColumnIndex === -1) {
      dateColumnIndex = headers.length;
      sheet.getRange(1, dateColumnIndex + 1).setValue(today);
      Logger.log(`Created new date column at index ${dateColumnIndex + 1} for ${today}`);
    }
    
    // Find or create the employee row
    let empRowIndex = -1;
    for (let i = 1; i < data.length; i++) { // Start from row 1 (skip header)
      if (data[i][0] && data[i][0].toString().trim() === empId.toString().trim()) {
        empRowIndex = i;
        Logger.log(`Found employee ${empId} at row ${i + 1}`);
        break;
      }
    }
    
    // If employee row doesn't exist, create it
    if (empRowIndex === -1) {
      empRowIndex = data.length;
      sheet.getRange(empRowIndex + 1, 1).setValue(empId);
      Logger.log(`Created new employee row at ${empRowIndex + 1} for ${empId}`);
    }
    
    // Get the current data in the cell
    const targetCell = sheet.getRange(empRowIndex + 1, dateColumnIndex + 1);
    const currentValue = targetCell.getValue();
    
    Logger.log(`Current cell value: ${currentValue}`);
    
    // Create new entry object
    const newEntry = {
      project: project,
      task: task,
      start: start,
      end: end,
      timestamp: new Date().toISOString()
    };
    
    let updatedData = [];
    
    // Parse existing data if it exists
    if (currentValue && currentValue.toString().trim() !== '') {
      try {
        const existingData = JSON.parse(currentValue);
        if (Array.isArray(existingData)) {
          updatedData = existingData;
        }
      } catch (parseError) {
        Logger.log(`Error parsing existing data: ${parseError.toString()}`);
        updatedData = [];
      }
    }
    
    // Add new entry
    updatedData.push(newEntry);
    
    // Store updated data as JSON string
    const jsonString = JSON.stringify(updatedData);
    targetCell.setValue(jsonString);
    
    Logger.log(`Updated cell (${empRowIndex + 1}, ${dateColumnIndex + 1}) with: ${jsonString}`);
    Logger.log(`=== SECONDARY SHEET STORAGE COMPLETE ===`);
    
    return {
      success: true,
      empId: empId,
      date: today,
      row: empRowIndex + 1,
      column: dateColumnIndex + 1,
      entryCount: updatedData.length,
      message: `Stored checkout data for ${empId} on ${today}`
    };
    
  } catch (error) {
    Logger.log(`Error in storeCheckoutDataInSecondarySheet: ${error.toString()}`);
    return { error: `Failed to store data in secondary sheet: ${error.toString()}` };
  }
}

function handleCheckOut(email, empId, end, updatedTask, spreadsheetId) {
  try {
    Logger.log(`=== CHECK-OUT START ===`);
    Logger.log(`Email: ${email}, EmpId: ${empId}, End: ${end}, UpdatedTask: ${updatedTask}, SpreadsheetId: ${spreadsheetId}`);
    
    // Use provided spreadsheetId or fall back to default
    const sheetId = spreadsheetId || SPREADSHEET_ID;
    
    const sheet = SpreadsheetApp.openById(sheetId).getSheetByName('Timesheet');
    if (!sheet) {
      Logger.log('Timesheet sheet not found');
        }
      }
    }

    if (!foundEntry) {
      Logger.log(`No active check-in found in today's column to check out`);
      return { error: 'No active check-in found to check out. Please check in first.' };
    }
    
    Logger.log(`Check-out successful at ${end}`);
    Logger.log(`=== CHECK-OUT END ===`);
    
    return { 
      status: 'checkout_saved', 
      updatedEntryInfo,
      message: `Check-out successful at ${end}${updatedEntryInfo.taskUpdated ? ' with updated task description' : ''}`
    };
    Logger.log('Error in handleCheckOut: ' + error.toString());
    return { error: 'Failed to save check-out: ' + error.toString() };
    for (const employee of employees) {
      const empId = employee.EMP_ID;
      const empEmail = employee.EMAIL || '';
      const empName = employee.EMP_NAME || employee.NAME || employee.FIRST_NAME || empId;
      if (!empId || !empEmail) continue;
      // Use the employee's individual timesheet if available
      let sheet = null;
      if (employee.SHEETID) {
        try {
          sheet = SpreadsheetApp.openById(employee.SHEETID).getSheetByName('Timesheet');
        } catch (e) {
          Logger.log('Could not open individual sheet for empId ' + empId + ': ' + e.toString());
        }
      }
      if (!sheet) {
        sheet = getEmployeeTimesheetSheet(empId);
      }
      if (!sheet) {
        Logger.log('Timesheet not found for employee ' + empId);
        continue;
      }
      // Also get the common timesheet sheet in the main spreadsheet
      let commonSheet = null;
      try {
        commonSheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('Timesheet');
      } catch (e) {
        Logger.log('Could not open common Timesheet sheet: ' + e.toString());
      }
      const data = sheet.getDataRange().getValues();
      if (!data || data.length < 1) continue;
      const headers = data[0];
      let todayColIndex = -1;
      for (let i = 0; i < headers.length; i++) {
        const headerValue = headers[i];
        let normalizedDate = '';
        if (headerValue instanceof Date) {
          normalizedDate = Utilities.formatDate(headerValue, Session.getScriptTimeZone(), 'yyyy-MM-dd');
        } else if (headerValue) {
          normalizedDate = headerValue.toString().trim();
        }
        if (normalizedDate === today) {
          todayColIndex = i;
          break;
        }
      }
      if (todayColIndex === -1) continue;
      for (let row = 1; row < data.length; row++) {
        const cellValue = data[row][todayColIndex];
        if (cellValue && typeof cellValue === 'string' && cellValue.trim() !== '') {
          const parts = cellValue.split('|');
          if (parts.length === 4 && parts[3] === '') {
            const project = parts[0];
            const task = parts[1];
            const startTime = parts[2];
            // Also update the common Timesheet sheet if available
            if (commonSheet) {
              try {
                const commonData = commonSheet.getDataRange().getValues();
                const commonHeaders = commonData[0];
                let commonColIndex = -1;
                for (let i = 0; i < commonHeaders.length; i++) {
                  let normalizedDate = '';
                  if (commonHeaders[i] instanceof Date) {
                    normalizedDate = Utilities.formatDate(commonHeaders[i], Session.getScriptTimeZone(), 'yyyy-MM-dd');
                  } else if (commonHeaders[i]) {
                    normalizedDate = commonHeaders[i].toString().trim();
                  }
                  if (normalizedDate === today) {
                    commonColIndex = i;
                    break;
                  }
                }
                if (commonColIndex !== -1 && row < commonData.length) {
                  commonSheet.getRange(row + 1, commonColIndex + 1).setValue(cellValue);
                  Logger.log(`Updated common Timesheet for ${empId} row ${row + 1}`);
                }
              } catch (e) {
                Logger.log('Error updating common Timesheet: ' + e.toString());
              }
            }
            try {
              const subject = 'Reminder: Please Check Out from Your Timesheet';
              const body = `
    // Store the entry data in the secondary spreadsheet
    const secondaryResult = storeCheckoutDataInSecondarySheet(empId, project, task, start, end);
    Logger.log(`Secondary sheet storage result for addEntry: ${JSON.stringify(secondaryResult)}`);
    
    return {
      status: 'entry_added',
      row: nextRow,
      column: todayCol,
      data: entryData,
      secondaryResult: secondaryResult,
      message: `Entry added successfully for ${project} - ${task} from ${start} to ${end}`
    };
  } catch (error) {
    return { error: 'Failed to add entry: ' + error.toString() };
  }
}

  try {
    Logger.log(`=== GET LOGS START ===`);
              MailApp.sendEmail(empEmail, subject, body);
              Logger.log(`Reminder email sent to ${empName} (${empEmail}) for active task: ${project} - ${task}`);
              remindersSent++;
              reminderResults.push({
                empId: empId,
                empName: empName,
                empEmail: empEmail,
                project: project,
                task: task,
                startTime: startTime,
                row: row + 1,
                column: todayColIndex + 1
              });
            } catch (emailError) {
              Logger.log(`Failed to send email to ${empEmail}: ${emailError.toString()}`);
            }
          }
        }
      }
    }
    Logger.log(`Fetching logs for email: ${email}, empId: ${empId}`);
    
    const sheetId = spreadsheetId || SPREADSHEET_ID;
    const sheet = SpreadsheetApp.openById(sheetId).getSheetByName('Timesheet');
    if (!sheet) {
      Logger.log('Timesheet sheet not found');
      return { error: 'Timesheet sheet not found' };
    }
    
    const data = sheet.getDataRange().getValues();
    if (data.length < 1) {
      Logger.log('No data in timesheet');
      return { logs: {} };
    }
    
    const headers = data[0];
    const logs = {};
    
    Logger.log(`Sheet has ${data.length} rows and ${headers.length} columns`);
    Logger.log(`Headers: ${JSON.stringify(headers)}`);
    
    // Get all date columns from headers
    const allAvailableDates = [];
    const dateColumns = [];
    
    for (let c = 0; c < headers.length; c++) {
      const headerValue = headers[c];
      if (headerValue) {
        let normalizedDate = '';
        
        if (headerValue instanceof Date) {
          normalizedDate = Utilities.formatDate(headerValue, Session.getScriptTimeZone(), 'yyyy-MM-dd');
        } else {
          const headerStr = headerValue.toString().trim();
          
          if (headerStr.match(/^\d{4}-\d{2}-\d{2}$/)) {
            normalizedDate = headerStr;
          } else if (headerStr.match(/^\d{2}-\d{2}-\d{4}$/)) {
            const parts = headerStr.split('-');
            normalizedDate = `${parts[2]}-${parts[1]}-${parts[0]}`;
          } else if (headerStr.match(/^\d{2}\/\d{2}\/\d{4}$/)) {
            const parts = headerStr.split('/');
            normalizedDate = `${parts[2]}-${parts[1]}-${parts[0]}`;
          }
        }
        
        if (normalizedDate && normalizedDate.trim() !== '' && normalizedDate.match(/^\d{4}-\d{2}-\d{2}$/)) {
          allAvailableDates.push(normalizedDate);
          dateColumns.push({ date: normalizedDate, column: c });
        }
      }
    }
    
    Logger.log(`Found ${dateColumns.length} date columns: ${JSON.stringify(dateColumns)}`);
    
    // Search through all rows for entries in each date column
    for (const dateCol of dateColumns) {
      const columnEntries = [];
      
      // Go through all data rows (skip header row)
      for (let row = 1; row < data.length; row++) {
        const cellValue = data[row][dateCol.column];
        
        if (cellValue && typeof cellValue === 'string' && cellValue.trim() !== '') {
          // Parse the pipe-separated data: project|task|start|end
          const parts = cellValue.split('|');
          
          if (parts.length >= 3) { // At least project, task, and start time
            const entry = {
              project: parts[0] || '',
              task: parts[1] || '',
              start: parts[2] || '',
              end: parts[3] || null // End time might be empty for active entries
            };
            
            columnEntries.push(entry);
            Logger.log(`Found entry on ${dateCol.date} at row ${row + 1}: ${JSON.stringify(entry)}`);
          }
        }
      }
      
      if (columnEntries.length > 0) {
        logs[dateCol.date] = columnEntries;
        Logger.log(`Total entries for ${dateCol.date}: ${columnEntries.length}`);
      }
    }
    
    // Sort all dates chronologically 
    const allSortedDates = allAvailableDates.sort((a, b) => a.localeCompare(b));
    
    // Get last 7 days for default display
    const defaultDisplayDates = allSortedDates.slice(-7);
    
    Logger.log(`Total logs found: ${Object.keys(logs).length} days`);
    Logger.log(`Available dates in sheet: ${JSON.stringify(allAvailableDates)}`);
    Logger.log(`Default display dates (last 7): ${JSON.stringify(defaultDisplayDates)}`);
    Logger.log(`All logs: ${JSON.stringify(logs)}`);
    Logger.log(`=== GET LOGS END ===`);
    
    return { 
      logs: logs, 
      availableDates: defaultDisplayDates, // Last 7 days for default display
      allDates: allSortedDates // All dates available in chronological order
    };
  } catch (error) {
    Logger.log('Error in getEmployeeTimesheetLogs: ' + error.toString());
    return { error: 'Failed to retrieve timesheet logs: ' + error.toString() };
  }
}

// Cleanup function to remove duplicate date columns
// Cleanup function to remove duplicate date columns

// Function to clean up duplicate date columns (run this once to fix existing duplicates)
function cleanupDuplicateDateColumns(spreadsheetId) {
  try {
    const sheetId = spreadsheetId || SPREADSHEET_ID;
    const sheet = SpreadsheetApp.openById(sheetId).getSheetByName('Timesheet');
    if (!sheet) {
      Logger.log('Timesheet sheet not found');
      return { error: 'Timesheet sheet not found' };
    }
    
    const data = sheet.getDataRange().getValues();
    const headers = data[0];
    
    Logger.log('=== CLEANUP START ===');
    Logger.log('Current headers: ' + JSON.stringify(headers));
    
    // Find all unique dates and their columns
    const dateColumns = new Map();
    const duplicateColumns = [];
    
    for (let i = 1; i < headers.length; i++) { // Start from column 1 (skip EMP_ID)
      const headerValue = headers[i];
      let normalizedDate = '';
      
      if (headerValue) {
        if (headerValue instanceof Date) {
          normalizedDate = Utilities.formatDate(headerValue, Session.getScriptTimeZone(), 'yyyy-MM-dd');
        } else {
          normalizedDate = headerValue.toString().trim();
        }
        
        // Check if this date already exists
        if (dateColumns.has(normalizedDate)) {
          // This is a duplicate
          duplicateColumns.push({ column: i + 1, date: normalizedDate });
          Logger.log(`Found duplicate date "${normalizedDate}" in column ${i + 1}`);
        } else {
          // First occurrence of this date
          dateColumns.set(normalizedDate, i + 1);
          Logger.log(`First occurrence of date "${normalizedDate}" in column ${i + 1}`);
        }
      }
    }
    
    if (duplicateColumns.length === 0) {
      Logger.log('No duplicate columns found');
      return { message: 'No duplicate columns found' };
    }
    
    // Merge data from duplicate columns into the first occurrence
    for (const duplicate of duplicateColumns) {
      const originalCol = dateColumns.get(duplicate.date);
      Logger.log(`Merging data from column ${duplicate.column} into column ${originalCol} for date "${duplicate.date}"`);
      
      // Go through each row and merge data
      for (let row = 2; row <= data.length; row++) {
        const originalCell = sheet.getRange(row, originalCol);
        const duplicateCell = sheet.getRange(row, duplicate.column);
        
        const originalValue = originalCell.getValue();
        const duplicateValue = duplicateCell.getValue();
        
        if (duplicateValue && duplicateValue !== '') {
          if (originalValue && originalValue !== '') {
            // Both have data, need to merge JSON arrays
            try {
              const originalLogs = JSON.parse(originalValue);
              const duplicateLogs = JSON.parse(duplicateValue);
              
              if (Array.isArray(originalLogs) && Array.isArray(duplicateLogs)) {
                const mergedLogs = [...originalLogs, ...duplicateLogs];
                originalCell.setValue(JSON.stringify(mergedLogs));
                Logger.log(`Merged logs for row ${row}: ${originalLogs.length} + ${duplicateLogs.length} = ${mergedLogs.length} entries`);
              }
            } catch (e) {
              Logger.log(`Error merging logs for row ${row}: ${e.toString()}`);
            }
          } else {
            // Only duplicate has data, copy it
            originalCell.setValue(duplicateValue);
            Logger.log(`Copied data from duplicate column to original for row ${row}`);
          }
          
          // Clear the duplicate cell
          duplicateCell.clear();
        }
      }
    }
    
    // Delete the duplicate columns (from right to left to maintain column indices)
    const columnsToDelete = duplicateColumns.map(d => d.column).sort((a, b) => b - a);
    for (const colIndex of columnsToDelete) {
      sheet.deleteColumn(colIndex);
      Logger.log(`Deleted duplicate column ${colIndex}`);
    }
    
    Logger.log('=== CLEANUP END ===');
    return { 
      message: `Cleaned up ${duplicateColumns.length} duplicate columns`,
      mergedColumns: duplicateColumns.length
    };
    
  } catch (error) {
    Logger.log('Error in cleanupDuplicateDateColumns: ' + error.toString());
    return { error: 'Failed to cleanup duplicate columns: ' + error.toString() };
  }
}

// Debug function to test data retrieval
function testGetLogs(spreadsheetId) {
  // Replace with actual test email and empId
  const testEmail = "test@example.com";
  const testEmpId = "EMP001";
  
  Logger.log('=== TESTING GET LOGS ===');
  const sheetId = spreadsheetId || SPREADSHEET_ID;
  const result = getEmployeeTimesheetLogs(testEmail, testEmpId, sheetId);
  Logger.log('Test result: ' + JSON.stringify(result));
  
  // Also test the sheet structure
  const sheet = SpreadsheetApp.openById(sheetId).getSheetByName('Timesheet');
  if (sheet) {
    const data = sheet.getDataRange().getValues();
    Logger.log('Sheet structure:');
    Logger.log('Headers: ' + JSON.stringify(data[0]));
    for (let i = 1; i < Math.min(5, data.length); i++) {
      Logger.log(`Row ${i + 1}: ${JSON.stringify(data[i])}`);
    }
  }
  
  return result;
}

// Utility: Get the per-employee timesheet sheet by empId
function getEmployeeTimesheetSheet(empId) {
  try {
    const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheetName = 'Timesheet_' + empId;
    let sheet = spreadsheet.getSheetByName(sheetName);
    if (!sheet) {
      sheet = spreadsheet.insertSheet(sheetName);
    }
    return sheet;
  } catch (error) {
    Logger.log('Error in getEmployeeTimesheetSheet for empId ' + empId + ': ' + error.toString());
    return null;
  }
}

// Function to send reminder emails at 9:00 PM for users who are still checked in
function sendCheckoutReminderEmails() {
  try {
    Logger.log('=== CHECKOUT REMINDER EMAIL START ===');
    const now = new Date();
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();
    if (!testingMode && !(currentHour === 12 && currentMinute >= 0 && currentMinute <= 55)) {
      Logger.log(`Not within 11:08–11:15. Current time: ${currentHour}:${currentMinute}. Skipping reminder emails.`);
      return { message: 'Not within 11:08–11:15, skipping reminder emails' };
    }
    Logger.log(`11:08–11:15 window detected: ${currentHour}:${currentMinute}. Checking for active tasks...`);
    const today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
    Logger.log(`Looking for active tasks for today: ${today}`);
    const employees = getAllEmployees(SPREADSHEET_ID);
    if (!employees || employees.length === 0) {
      Logger.log('No employee data found');
      return { error: 'No employee data found' };
    }
    let remindersSent = 0;
    const reminderResults = [];
    for (const employee of employees) {
      const empId = employee.EMP_ID;
      const empEmail = employee.EMAIL || '';
      const empName = employee.EMP_NAME || employee.NAME || employee.FIRST_NAME || empId;
      if (!empId || !empEmail) continue;
      // Use the employee's individual timesheet if available
      let sheet = null;
      if (employee.SHEETID) {
        try {
          sheet = SpreadsheetApp.openById(employee.SHEETID).getSheetByName('Timesheet');
        } catch (e) {
          Logger.log('Could not open individual sheet for empId ' + empId + ': ' + e.toString());
        }
      }
      if (!sheet) {
        sheet = getEmployeeTimesheetSheet(empId);
      }
      if (!sheet) {
        Logger.log('Timesheet not found for employee ' + empId);
        continue;
      }
      const data = sheet.getDataRange().getValues();
      if (!data || data.length < 1) continue;
      const headers = data[0];
      let todayColIndex = -1;
      for (let i = 0; i < headers.length; i++) {
        const headerValue = headers[i];
        let normalizedDate = '';
        if (headerValue instanceof Date) {
          normalizedDate = Utilities.formatDate(headerValue, Session.getScriptTimeZone(), 'yyyy-MM-dd');
        } else if (headerValue) {
          normalizedDate = headerValue.toString().trim();
        }
        if (normalizedDate === today) {
          todayColIndex = i;
          break;
        }
      }
      if (todayColIndex === -1) continue;
      for (let row = 1; row < data.length; row++) {
        const cellValue = data[row][todayColIndex];
        if (cellValue && typeof cellValue === 'string' && cellValue.trim() !== '') {
          const parts = cellValue.split('|');
          if (parts.length === 4 && parts[3] === '') {
            const project = parts[0];
            const task = parts[1];
            const startTime = parts[2];
            try {
              const subject = 'Reminder: Please Check Out from Your Timesheet';
              const body = `
Dear ${empName},

This is a friendly reminder that you are still checked in to your timesheet.

Current Active Task:
• Project: ${project}
• Task: ${task}
• Check-in Time: ${startTime}
• Date: ${today}

Please remember to check out when you finish your work day to ensure accurate time tracking.

You can access your timesheet to check out at: [Your Timesheet URL]

Best regards,
HR Team

---
This is an automated message. Please do not reply to this email.
              `.trim();
              MailApp.sendEmail(empEmail, subject, body);
              Logger.log(`Reminder email sent to ${empName} (${empEmail}) for active task: ${project} - ${task}`);
              remindersSent++;
              reminderResults.push({
                empId: empId,
                empName: empName,
                empEmail: empEmail,
                project: project,
                task: task,
                startTime: startTime,
                row: row + 1,
                column: todayColIndex + 1
              });
            } catch (emailError) {
              Logger.log(`Failed to send email to ${empEmail}: ${emailError.toString()}`);
            }
          }
        }
      }
    }
    Logger.log(`=== CHECKOUT REMINDER EMAIL COMPLETE ===`);
    Logger.log(`Total reminder emails sent: ${remindersSent}`);
    return {
      success: true,
      timestamp: now.toISOString(),
      todayDate: today,
      remindersSent: remindersSent,
      results: reminderResults,
      message: `Checkout reminder emails sent. ${remindersSent} reminders sent at 11:10 AM.`
    };
  } catch (error) {
    Logger.log(`Error in sendCheckoutReminderEmails: ${error.toString()}`);
    Logger.log(`Error stack: ${error.stack}`);
    return {
      error: `Failed to send reminder emails: ${error.toString()}`,
      timestamp: new Date().toISOString()
    };
  }
}

function autoCheckoutMidnightTasks() {
  try {
    Logger.log('=== AUTO MIDNIGHT CHECKOUT START ===');
    const now = new Date();
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();

    // Same 11:08–11:15 window check as reminder function
    if (!testingMode && !(currentHour === 12 && currentMinute >= 8 && currentMinute <= 55)) {
      Logger.log(`Not within 11:08–11:15. Current time: ${currentHour}:${currentMinute}. Skipping auto-checkout.`);
      return { message: 'Not within 11:08–11:15, skipping auto-checkout' };
    }

    Logger.log(`11:08–11:15 window detected: ${currentHour}:${currentMinute}. Checking yesterday's active tasks...`);

    // Yesterday's date in yyyy-MM-dd
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate());
    const yesterdayISO = Utilities.formatDate(yesterday, Session.getScriptTimeZone(), 'yyyy-MM-dd');
    Logger.log(`Looking for active tasks from yesterday: ${yesterdayISO}`);

    // Get all employees
    const employees = getAllEmployees(SPREADSHEET_ID);
    if (!employees || employees.length === 0) {
      Logger.log('No employee data found');
      return { error: 'No employee data found' };
    }

    let autoCheckoutsPerformed = 0;
    const autoCheckoutResults = [];

    for (const employee of employees) {
      const empId = employee.EMP_ID;
      const empEmail = employee.EMAIL || '';
      const empName = employee.EMP_NAME || employee.NAME || employee.FIRST_NAME || empId;
      if (!empId) continue;

      // Get employee's individual timesheet if available
      let sheet = null;
      if (employee.SHEETID) {
        try {
          sheet = SpreadsheetApp.openById(employee.SHEETID).getSheetByName('Timesheet');
        } catch (e) {
          Logger.log('Could not open individual sheet for empId ' + empId + ': ' + e.toString());
        }
      }
      if (!sheet) {
        sheet = getEmployeeTimesheetSheet(empId);
      }
      if (!sheet) {
        Logger.log('Timesheet not found for employee ' + empId);
        continue;
      }

      const data = sheet.getDataRange().getValues();
      if (!data || data.length < 1) continue;

      // Find yesterday's column
      const headers = data[0];
      let yesterdayColIndex = -1;
      for (let i = 0; i < headers.length; i++) {
        let normalizedDate = '';
        if (headers[i] instanceof Date) {
          normalizedDate = Utilities.formatDate(headers[i], Session.getScriptTimeZone(), 'yyyy-MM-dd');
        } else if (headers[i]) {
          normalizedDate = headers[i].toString().trim();
        }
        if (normalizedDate === yesterdayISO) {
          yesterdayColIndex = i;
          break;
        }
      }
      if (yesterdayColIndex === -1) continue;

      // Loop through rows to find active tasks
      for (let row = 1; row < data.length; row++) {
        const cellValue = data[row][yesterdayColIndex];
        if (cellValue && typeof cellValue === 'string' && cellValue.trim() !== '') {
          const parts = cellValue.split('|');
          if (parts.length === 4 && parts[3] === '') {
            // Still checked in
            const project = parts[0];
            const originalTask = parts[1];
            const startTime = parts[2];
            const autoCheckoutTime = "23:59:59";
            const updatedTask = originalTask + " (Auto-checkout at midnight)";
            const updatedData = `${project}|${updatedTask}|${startTime}|${autoCheckoutTime}`;

            // Update cell in timesheet itself
            sheet.getRange(row + 1, yesterdayColIndex + 1).setValue(updatedData);
            Logger.log(`Auto-checkout performed for ${empId} on row ${row + 1}`);

            // Send notification email if available
            if (empEmail) {
              try {
                const subject = 'Auto-Checkout Notification - Timesheet';
                const emailBody = `
Dear ${empName},

Your timesheet entry has been automatically checked out at midnight.

Auto-Checkout Details:
• Project: ${project}
• Task: ${originalTask}
• Check-in Time: ${startTime}
• Auto-Checkout Time: ${autoCheckoutTime}
• Date: ${yesterdayISO}

This automatic checkout was performed because you remained checked in past midnight. Please ensure to check out manually before the end of your work day in the future.

Best regards,
HR Team

---
This is an automated message. Please do not reply to this email.
                `.trim();
                MailApp.sendEmail(empEmail, subject, emailBody);
                Logger.log(`Auto-checkout notification sent to ${empName} (${empEmail})`);
              } catch (emailError) {
                Logger.log(`Failed to send auto-checkout email to ${empEmail}: ${emailError.toString()}`);
              }
            }

            // Track result
            autoCheckoutsPerformed++;
            autoCheckoutResults.push({
              empId,
              empName,
              empEmail,
              project,
              originalTask,
              startTime,
              checkoutTime: autoCheckoutTime,
              updatedTask,
              row: row + 1,
              column: yesterdayColIndex + 1
            });
          }
        }
      }
    }

    Logger.log(`=== AUTO MIDNIGHT CHECKOUT COMPLETE ===`);
    Logger.log(`Total auto-checkouts performed: ${autoCheckoutsPerformed}`);

    return {
      success: true,
      timestamp: now.toISOString(),
      yesterdayDate: yesterdayISO,
      autoCheckoutsPerformed,
      results: autoCheckoutResults,
      message: `Auto-checkout completed. ${autoCheckoutsPerformed} tasks checked out at midnight.`
    };
  } catch (error) {
    Logger.log(`Error in autoCheckoutMidnightTasks: ${error.toString()}`);
    Logger.log(`Error stack: ${error.stack}`);
    return {
      error: `Failed to perform auto-checkout: ${error.toString()}`,
      timestamp: new Date().toISOString()
    };
  }
}


// Function to set up time-based triggers for automated functions
function setupTimeTriggers() {
  try {
    Logger.log('=== SETTING UP TIME TRIGGERS ===');
    
    // Delete any existing triggers first to avoid duplicates
    deleteAllTimeTriggers();
    
    // Create trigger for 11:10 AM daily reminder emails
    const reminderTrigger = ScriptApp.newTrigger('sendCheckoutReminderEmails')
      .timeBased()
      .everyDays(1)
      .atHour(11) // 11:00 AM
      .nearMinute(10) // 11:10 AM
      .create();
    Logger.log('Created daily trigger for 11:10 AM reminder emails');
    // Create trigger for 11:10 AM auto-checkout
    const autoCheckoutTrigger = ScriptApp.newTrigger('autoCheckoutMidnightTasks')
      .timeBased()
      .everyDays(1)
      .atHour(11) // 11:00 AM
      .nearMinute(10) // 11:10 AM
      .create();
    Logger.log('Created daily trigger for 11:10 AM auto-checkout');
    
    Logger.log('=== TIME TRIGGERS SETUP COMPLETE ===');
    
    return {
      success: true,
      message: 'Time-based triggers set up successfully',
      triggers: [
        {
          function: 'sendCheckoutReminderEmails',
          schedule: 'Daily at 11:10 AM',
          id: reminderTrigger.getUniqueId()
        },
        {
          function: 'autoCheckoutMidnightTasks',
          schedule: 'Daily at 11:10 AM',
          id: autoCheckoutTrigger.getUniqueId()
        }
      ]
    };
    
  } catch (error) {
    Logger.log(`Error setting up triggers: ${error.toString()}`);
    return {
      error: `Failed to set up triggers: ${error.toString()}`
    };
  }
}

// Function to delete all existing time-based triggers
function deleteAllTimeTriggers() {
  try {
    Logger.log('=== DELETING EXISTING TRIGGERS ===');
    
    const triggers = ScriptApp.getProjectTriggers();
    let deletedCount = 0;
    
    for (const trigger of triggers) {
      // Delete triggers for our specific functions
      if (trigger.getHandlerFunction() === 'sendCheckoutReminderEmails' || 
          trigger.getHandlerFunction() === 'autoCheckoutMidnightTasks') {
        ScriptApp.deleteTrigger(trigger);
        deletedCount++;
        Logger.log(`Deleted trigger for function: ${trigger.getHandlerFunction()}`);
      }
    }
    
    Logger.log(`=== DELETED ${deletedCount} EXISTING TRIGGERS ===`);
    
    return {
      success: true,
      deletedCount: deletedCount,
      message: `Deleted ${deletedCount} existing triggers`
    };
    
  } catch (error) {
    Logger.log(`Error deleting triggers: ${error.toString()}`);
    return {
      error: `Failed to delete triggers: ${error.toString()}`
    };
  }
}

// Function to list all current triggers
function listAllTriggers() {
  try {
    Logger.log('=== LISTING ALL TRIGGERS ===');
    
    const triggers = ScriptApp.getProjectTriggers();
    const triggerList = [];
    
    for (const trigger of triggers) {
      const triggerInfo = {
        function: trigger.getHandlerFunction(),
        type: trigger.getTriggerSourceType().toString(),
        id: trigger.getUniqueId()
      };
      
      // Add specific details for time-based triggers
      if (trigger.getTriggerSourceType() === ScriptApp.TriggerSourceType.CLOCK) {
        triggerInfo.eventType = trigger.getEventType().toString();
      }
      
      triggerList.push(triggerInfo);
      Logger.log(`Trigger: ${JSON.stringify(triggerInfo)}`);
    }
    
    Logger.log(`=== FOUND ${triggerList.length} TRIGGERS ===`);
    
    return {
      success: true,
      totalTriggers: triggerList.length,
      triggers: triggerList
    };
    
  } catch (error) {
    Logger.log(`Error listing triggers: ${error.toString()}`);
    return {
      error: `Failed to list triggers: ${error.toString()}`
    };
  }
}

// Manual function to test the reminder email functionality (for testing purposes)
function testReminderEmails() {
  Logger.log('=== TESTING REMINDER EMAILS ===');
  
  // Temporarily override the time check for testing
  var originalTestingMode = testingMode;
  testingMode = true;
  const result = sendCheckoutReminderEmails();
  Logger.log('Test result: ' + JSON.stringify(result));
  testingMode = originalTestingMode;
  return result;
}

// Manual function to test the auto-checkout functionality (for testing purposes)
function testAutoCheckout() {
  Logger.log('=== TESTING AUTO CHECKOUT ===');
  
  // Temporarily override the time check for testing
  var originalTestingMode = testingMode;
  testingMode = true;
  const autoCheckoutResult = autoCheckoutMidnightTasks();
  Logger.log('AutoCheckout Test result: ' + JSON.stringify(autoCheckoutResult));
  const reminderResult = sendCheckoutReminderEmails();
  Logger.log('ReminderEmails Test result: ' + JSON.stringify(reminderResult));
  testingMode = originalTestingMode;
  return {
    autoCheckoutResult,
    reminderResult
  };
}