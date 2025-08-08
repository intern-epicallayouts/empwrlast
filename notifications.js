/**
 * Entry point for GET requests to fetch notifications.
 * Usage: ?action=fetchNotifications&sheetId=...
 */
function doGet(e) {
  var action = e.parameter.action;
  var sheetId = e.parameter.sheetId;
  if (action === 'fetchNotifications' && sheetId) {
    var notifications = fetchNotifications(sheetId);
    return ContentService.createTextOutput(JSON.stringify({
      success: true,
      data: notifications
    })).setMimeType(ContentService.MimeType.JSON);
  }
  return ContentService.createTextOutput(JSON.stringify({
    success: false,
    message: 'Invalid action or missing sheetId'
  })).setMimeType(ContentService.MimeType.JSON);
}
/**
 * Adds a notification to the Notifications sheet in the given spreadsheet.
 * @param {string} sheetId - The Google Sheet ID.
 * @param {string} type - Type of notification (e.g., 'Leave', 'Document', 'Ticket').
 * @param {string} message - Notification message.
 * @param {object} [meta] - Optional metadata object to store extra info.
 * @returns {void}
 */
function addNotification(sheetId, type, message, meta) {
  var ss = SpreadsheetApp.openById(sheetId);
  var sheet = ss.getSheetByName('Notifications');
  if (!sheet) {
    sheet = ss.insertSheet('Notifications');
    sheet.appendRow(['Timestamp', 'Type', 'Message', 'Meta']);
  }
  var timestamp = new Date();
  var metaStr = meta ? JSON.stringify(meta) : '';
  sheet.appendRow([timestamp, type, message, metaStr]);
}

/**
 * Fetches all notifications from the Notifications sheet.
 * @param {string} sheetId - The Google Sheet ID.
 * @returns {Array} Array of notification objects.
 */
function fetchNotifications(sheetId) {
  var ss = SpreadsheetApp.openById(sheetId);
  var sheet = ss.getSheetByName('Notifications');
  if (!sheet) return [];
  var data = sheet.getDataRange().getValues();
  if (data.length < 2) return [];
  var headers = data[0];
  return data.slice(1).map(function(row) {
    var obj = {};
    headers.forEach(function(h, i) {
      obj[h] = row[i];
    });
    // Parse meta if present
    if (obj.Meta) {
      try {
        obj.Meta = JSON.parse(obj.Meta);
      } catch (e) {
        obj.Meta = obj.Meta;
      }
    }
    return obj;
  });
}
