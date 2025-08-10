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

    const data = sheet.getDataRange().getValues();
    if (data.length === 0) return null;

    const headers = data[0];
    let todayCol = -1;
    for (let i = 0; i < headers.length; i++) {
      let normalizedDate = '';
      if (headers[i] instanceof Date) {
        normalizedDate = Utilities.formatDate(headers[i], Session.getScriptTimeZone(), 'yyyy-MM-dd');
      } else if (headers[i]) {
        normalizedDate = headers[i].toString().trim();
      }
      if (normalizedDate === today) {
        todayCol = i + 1; // 1-based index for getRange
        break;
      }
    }
    if (todayCol === -1) {
      // Add today's date as a new column
      sheet.insertColumnAfter(headers.length);
      sheet.getRange(1, headers.length + 1).setValue(today);
      todayCol = headers.length + 1;
      Logger.log(`Added new column for today at index ${todayCol}`);
    }
    return todayCol;
  } catch (error) {
    Logger.log(`Error in ensureTodayColumn: ${error.toString()}`);
    return null;
  } finally {
    lock.releaseLock();
  }
}

// --- STUBS FOR MISSING FUNCTIONS ---

function handleCheckIn(email, empId, project, task, start, spreadsheetId) {
  // Implement your check-in logic here
  return { status: "checkin_saved", message: "Check-in successful" };
}

function handleCheckOut(email, empId, end, updatedTask, spreadsheetId) {
  // Implement your check-out logic here
  return { status: "checkout_saved", message: "Check-out successful" };
}

function handleAddEntry(email, empId, project, task, start, end, spreadsheetId) {
  // Implement your add entry logic here
  return { status: "entry_added", message: "Entry added successfully" };
}

function getEmployeeTimesheetLogs(email, empId, spreadsheetId) {
  // Implement your log retrieval logic here
  return { logs: {}, availableDates: [], allDates: [] };
}

function cleanupDuplicateDateColumns(spreadsheetId) {
  // Implement your cleanup logic here
  return { message: "Cleanup not implemented" };
}

function testGetLogs(spreadsheetId) {
  // Implement your test logic here
  return { message: "Test not implemented" };
}

// ...rest of your code (triggers, etc.)...