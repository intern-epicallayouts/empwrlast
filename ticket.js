// Import addNotification from notifications.js
// This works in Apps Script if both scripts are in the same project, otherwise copy the function directly.
const MASTER_SHEET_ID="1WGvnJUF5n1ZoKHk5y8DzztYSuKhuNJBb-mquGwiRZ1w";
function doGet(e) {
  const action = e.parameter.action;
  if (action === "fetch") {
    return getAllTickets(e);
  } else if (action === "append") {
    return appendTicket(e);
  } else {
    return ContentService.createTextOutput(JSON.stringify({
      success: false,
      message: "Invalid or missing action"
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

function appendTicket(e) {
  const { sheetId, title, priority, reason, status } = e.parameter;

  if (!sheetId || !title || !priority || !reason || !status) {
    return createResponse(false, "Missing one or more required parameters");
  }

  try {
    const master = SpreadsheetApp.openById(MASTER_SHEET_ID);

    // ✅ Step 1: Access global ticket count
    const countSheet = master.getSheetByName("COUNT");
    if (!countSheet) throw new Error("COUNT sheet not found in master");

    const currentCount = parseInt(countSheet.getRange("A2").getValue(), 10) || 0;
    const newCount = currentCount + 1;

    // ✅ Step 2: Update count back to sheet
    countSheet.getRange("A2").setValue(newCount);

    // ✅ Step 3: Generate ticket ID
    const ticketId = "TKT" + newCount.toString().padStart(4, "0");


    // ✅ Step 4: Append to employee's Tickets sheet
    const ticketSheet = SpreadsheetApp.openById(sheetId).getSheetByName("Tickets");
    ticketSheet.appendRow([ticketId, title, priority, reason, status, new Date()]);

    // Add notification to admin
    try {
      addNotification(
        "1WGvnJUF5n1ZoKHk5y8DzztYSuKhuNJBb-mquGwiRZ1w",
        "Ticket",
        `New ticket added: ${title} (${priority})`,
        { ticketId, title, priority, reason, status }
      );
    } catch (notifyErr) {
      // Optionally log notification error
    }

    return ContentService.createTextOutput(JSON.stringify({
      success: true,
      message: "Ticket added successfully",
      ticketId: ticketId
    })).setMimeType(ContentService.MimeType.JSON);

  } catch (error) {
    return createResponse(false, error.toString());
  }
}


function getAllTickets(e) {
  const sheetId = e.parameter.sheetId;

  if (!sheetId) {
    return createResponse(false, "Missing sheetId");
  }

  try {
    const sheet = SpreadsheetApp.openById(sheetId).getSheetByName("Tickets");
    const data = sheet.getDataRange().getValues();
    if (data.length === 0) {
      return createResponse(true, "Sheet is empty", []);
    }

    const headers = data[0];
    const tickets = data.slice(1).map(row => {
      const ticket = {};
      headers.forEach((header, index) => {
        ticket[header] = row[index];
      });
      return ticket;
    });

    return ContentService.createTextOutput(JSON.stringify({
      success: true,
      data: tickets
    })).setMimeType(ContentService.MimeType.JSON);

  } catch (error) {
    return createResponse(false, error.toString());
  }
}

function createResponse(success, message, data = null) {
  const result = { success, message };
  if (data !== null) result.data = data;
  return ContentService.createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}
// function testAppendTicket() {
//   try {
//     const e = {
//       parameter: {
//         action: "append",
//         sheetId: "1N-iu2jCa5buXt4xRDl8eyAzLa9P6n8cmcgiHOCO07Ek",  // Replace with actual employee's sheet ID
//         title: "Laptop Issue",
//         priority: "High",
//         reason: "Laptop not turning on",
//         status: "pending"
//       }
//     };
//     const response = appendTicket(e);
//     Logger.log("Test Response: " + response.getContent());
//   } catch (error) {
//     Logger.log("Test Error: " + error.message);
//   }
// }