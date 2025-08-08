/**
 * Fetches the current counts for LEAVE and DOCUMENT from the ADMIN_COUNT sheet.
 * @param {string} sheetId - The Google Sheet ID.
 * @returns {Object} { LEAVE: number, DOCUMENT: number }
 */
function fetchAdminCounts(sheetId) {
  Logger.log('Opening sheet with ID: ' + sheetId);
  var ss = SpreadsheetApp.openById(sheetId);
  var sheet = ss.getSheetByName('ADMIN_COUNT');
  if (!sheet) throw new Error('ADMIN_COUNT sheet not found');
  var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var values = sheet.getRange(2, 1, 1, sheet.getLastColumn()).getValues()[0];
  var result = {};
  header.forEach(function(col, idx) {
    result[col] = parseInt(values[idx], 10) || 0;
  });
  return result;
}

/**
 * Increments the count for a given type (LEAVE or DOCUMENT) in the ADMIN_COUNT sheet.
 * @param {string} sheetId - The Google Sheet ID.
 * @param {string} type - 'LEAVE' or 'DOCUMENT'
 */
function incrementAdminCount(sheetId, type) {
  var ss = SpreadsheetApp.openById(sheetId);
  var sheet = ss.getSheetByName('ADMIN_COUNT');
  if (!sheet) throw new Error('ADMIN_COUNT sheet not found');
  var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var colIdx = header.indexOf(type);
  if (colIdx === -1) throw new Error(type + ' column not found');
  var cell = sheet.getRange(2, colIdx + 1); // Row 2 for count
  var current = cell.getValue();
  cell.setValue((parseInt(current, 10) || 0) + 1);
}

/**
 * Decrements the count for a given type (LEAVE or DOCUMENT) in the ADMIN_COUNT sheet.
 * @param {string} sheetId - The Google Sheet ID.
 * @param {string} type - 'LEAVE' or 'DOCUMENT'
 */
function decrementAdminCount(sheetId, type) {
  var ss = SpreadsheetApp.openById(sheetId);
  var sheet = ss.getSheetByName('ADMIN_COUNT');
  if (!sheet) throw new Error('ADMIN_COUNT sheet not found');
  var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var colIdx = header.indexOf(type);
  if (colIdx === -1) throw new Error(type + ' column not found');
  var cell = sheet.getRange(2, colIdx + 1); // Row 2 for count
  var current = cell.getValue();
  var newValue = (parseInt(current, 10) || 0) - 1;
  cell.setValue(newValue < 0 ? 0 : newValue);
}

// Web app entry point for API requests
function doPost(e) {
  Logger.log(JSON.stringify(e)); // <-- Add this

  var params = {};
  try {
    if (e.postData && e.postData.contents) {
      params = JSON.parse(e.postData.contents);
    } else if (e.parameter) {
      params = e.parameter;
    }
  } catch (err) {
    params = e.parameter || {};
  }

  var action = params.action;
  var sheetId = params.sheetId;
  var type = params.type;
  var callback = params.callback;

  // Hardcoded for fetchCounts
  var ADMIN_COUNT_SHEET_ID = '1WGvnJUF5n1ZoKHk5y8DzztYSuKhuNJBb-mquGwiRZ1w';
  var result = {};

  try {
    if (action === 'fetchCounts') {
      result = fetchAdminCounts(ADMIN_COUNT_SHEET_ID);
    } else if (action === 'increment' && sheetId && type) {
      incrementAdminCount(sheetId, type);
      result = { success: true };
    } else if (action === 'decrement' && sheetId && type) {
      decrementAdminCount(sheetId, type);
      result = { success: true };
    } else {
      result = { error: 'Invalid action or missing parameters' };
    }
  } catch (err) {
    result = { error: err.message };
  }

  var outputStr = '';
  if (callback) {
    outputStr = callback + '(' + JSON.stringify(result) + ');';
    return ContentService.createTextOutput(outputStr)
                         .setMimeType(ContentService.MimeType.JAVASCRIPT);
  } else {
    outputStr = JSON.stringify(result);
    return ContentService.createTextOutput(outputStr)
                         .setMimeType(ContentService.MimeType.JSON);
  }
}


// Optionally support GET requests for testing
function doGet(e) {
  return doPost(e);
}
