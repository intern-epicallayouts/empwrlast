// Import addNotification from notifications.js
// This works in Apps Script if both scripts are in the same project, otherwise copy the function directly.

// Remove the hardcoded SHEET_ID - will be passed as parameter
const REQUEST_SHEET = 'DocumentRequests';
const DRIVE_ROOT = '1yVtUIDGgg-BaaaLR2hXm2J-gvLH6HtsX'; // ELPL_Test root folder

// Helper function to get spreadsheet ID from parameters
function getSpreadsheetId(e) {
  return e.parameter.spreadsheetId || e.parameter.sheetId || null;
}

function doGet(e) {
  try {
    console.log('doGet called with parameters:', e.parameter);
    
    const action = e.parameter ? e.parameter.action : null;
    const callback = e.parameter ? e.parameter.callback : null; // For JSONP support
    
    console.log('Action:', action, 'Callback:', callback);
    
    if (!action) {
      const response = {
        status: "Document Request API is running",
        message: "Provide an 'action' parameter for API operations",
        timestamp: new Date().toISOString()
      };
      
      if (callback) {
        return ContentService.createTextOutput(`${callback}(${JSON.stringify(response)})`)
          .setMimeType(ContentService.MimeType.JAVASCRIPT);
      } else {
        return ContentService.createTextOutput(JSON.stringify(response))
          .setMimeType(ContentService.MimeType.JSON);
      }
    }

    let result;
    switch (action) {
      case 'addRequest':
        result = addRequest(e);
        break;
      case 'getAllHistory':
        result = getHistory(e);
        break;
      case 'getApprovedDocs':
        result = getApprovedDocs(e);
        break;
      case 'getPendingDocs':
        result = getPendingDocs(e);
        break;
      case 'getPayslips':
        result = getPayslips(e);
        break;
      case 'checkin':
        result = handleCheckIn(e);
        break;
      case 'checkout':
        result = handleCheckOut(e);
        break;
      case 'addEntry':
        result = handleAddEntry(e);
        break;
      case 'getLogs':
        result = getEmployeeTimesheetLogs(e);
        break;
      case 'cleanup':
        result = cleanupDuplicateDateColumns(e);
        break;
      case 'test':
        result = { status: 'success', message: 'API is working!', timestamp: new Date().toISOString() };
        break;
      default:
        result = { error: 'Invalid action: ' + action };
    }
    
    // Handle direct function calls that return ContentService objects
    if (result && typeof result.getContent === 'function') {
      return result;
    }
    
    if (callback) {
      return ContentService.createTextOutput(`${callback}(${JSON.stringify(result)})`)
        .setMimeType(ContentService.MimeType.JAVASCRIPT);
    } else {
      return ContentService.createTextOutput(JSON.stringify(result))
        .setMimeType(ContentService.MimeType.JSON);
    }
    
  } catch (error) {
    console.error('Error in doGet:', error);
    const errorResponse = { error: 'Server error: ' + error.toString() };
    
    const callback = e.parameter ? e.parameter.callback : null;
    if (callback) {
      return ContentService.createTextOutput(`${callback}(${JSON.stringify(errorResponse)})`)
        .setMimeType(ContentService.MimeType.JAVASCRIPT);
    } else {
      return ContentService.createTextOutput(JSON.stringify(errorResponse))
        .setMimeType(ContentService.MimeType.JSON);
    }
  }
}

function doPost(e) {
  try {
    console.log('doPost called with data:', e.postData);
    console.log('e.parameter:', e.parameter);
    
    // Parse form data from POST request - Apps Script handles URL-encoded data automatically
    let requestData = e.parameter || {};
    
    // If no parameters, try to parse post data
    if (Object.keys(requestData).length === 0 && e.postData && e.postData.contents) {
      if (e.postData.type === 'application/x-www-form-urlencoded') {
        // Parse URL-encoded form data manually if needed
        const params = new URLSearchParams(e.postData.contents);
        for (const [key, value] of params) {
          requestData[key] = value;
        }
      } else {
        // Try to parse as JSON
        try {
          requestData = JSON.parse(e.postData.contents);
        } catch (parseError) {
          console.error('Failed to parse JSON:', parseError);
          return ContentService.createTextOutput(JSON.stringify({
            error: 'Invalid request data format'
          }))
          .setMimeType(ContentService.MimeType.JSON);
        }
      }
    }

    console.log('Parsed request data:', requestData);
    
    const action = requestData.action;
    if (!action) {
      return ContentService.createTextOutput(JSON.stringify({
        error: 'Missing action parameter'
      }))
      .setMimeType(ContentService.MimeType.JSON);
    }

    // Create a mock event object for compatibility with existing functions
    const mockEvent = { parameter: requestData };
    let result;
    
    switch (action) {
      case 'addRequest':
        result = addRequest(mockEvent);
        break;
      case 'getAllHistory':
        result = getHistory(mockEvent);
        break;
      case 'getApprovedDocs':
        result = getApprovedDocs(mockEvent);
        break;
      case 'getPendingDocs':
        result = getPendingDocs(mockEvent);
        break;
      case 'getPayslips':
        result = getPayslips(mockEvent);
        break;
      case 'test':
        result = { status: 'success', message: 'API is working!', timestamp: new Date().toISOString() };
        break;
      default:
        result = { error: 'Invalid action: ' + action };
    }

    // Handle direct function calls that return ContentService objects
    if (result && typeof result.getContent === 'function') {
      return result;
    }

    return ContentService.createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);
    
  } catch (error) {
    console.error('Error in doPost:', error);
    return ContentService.createTextOutput(JSON.stringify({
      error: 'Server error: ' + error.toString()
    }))
    .setMimeType(ContentService.MimeType.JSON);
  }
}

// ✅ Add new request to sheet
function addRequest(e) {
  try {
    const spreadsheetId = getSpreadsheetId(e);
    if (!spreadsheetId) {
      return ContentService.createTextOutput(JSON.stringify({
        error: 'Missing spreadsheetId parameter'
      })).setMimeType(ContentService.MimeType.JSON);
    }

    const { docName, reason } = e.parameter;
    console.log('Adding request:', { docName, reason, spreadsheetId });
    
    const ss = SpreadsheetApp.openById(spreadsheetId);
    let sheet = ss.getSheetByName(REQUEST_SHEET);
    
    if (!sheet) {
      sheet = ss.insertSheet(REQUEST_SHEET);
      // Add headers - simplified structure without EMP_ID and EMP_NAME
      sheet.appendRow([
        'TIME_STAMP', 'DOCUMENT_NAME', 'REASON', 'STATUS'
      ]);
    }
    

    // Add the new request - simplified structure
    sheet.appendRow([
      new Date(),
      docName || '',
      reason || '',
      'Pending'
    ]);

    // Add notification to admin
    try {
      addNotification(
        '1WGvnJUF5n1ZoKHk5y8DzztYSuKhuNJBb-mquGwiRZ1w',
        'Document',
        `New document request: ${docName}`,
        { docName, reason }
      );
    } catch (notifyErr) {
      // Optionally log notification error
    }

    return ContentService.createTextOutput(JSON.stringify({ 
      status: 'success', 
      message: 'Request submitted successfully' 
    })).setMimeType(ContentService.MimeType.JSON);

  } catch (error) {
    console.error('Error adding request:', error);
    return ContentService.createTextOutput(JSON.stringify({
      error: 'Failed to add request: ' + error.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

// ✅ Get approved documents from employee's Drive Documents folder and spreadsheet
function getApprovedDocs(e) {
  try {
    const spreadsheetId = getSpreadsheetId(e);
    const empId = e.parameter.empId;
    
    if (!spreadsheetId) {
      return ContentService.createTextOutput(JSON.stringify({
        error: 'Missing spreadsheetId parameter'
      })).setMimeType(ContentService.MimeType.JSON);
    }

    console.log('Getting approved docs for employee:', empId);
    
    const approvedRequests = [];

    // Get approved requests from spreadsheet
    const ss = SpreadsheetApp.openById(spreadsheetId);
    const sheet = ss.getSheetByName(REQUEST_SHEET);
    
    if (sheet) {
      const data = sheet.getDataRange().getValues();
      if (data.length > 1) {
        const rows = data.slice(1); // Skip header row
        const spreadsheetApproved = rows.filter(row =>
          row[3] && row[3].toString().toLowerCase() === 'approved' // STATUS column
        ).map(row => {
          const timestamp = row[0];    // TIME_STAMP
          const docName = row[1];      // DOCUMENT_NAME
          const reason = row[2];       // REASON
          const status = row[3];       // STATUS
          
          // Try to find matching file in Drive for this approved document
          let driveFile = null;
          if (empId && docName) {
            driveFile = findMatchingDriveFile(empId, docName, timestamp);
          }
          
          return {
            timestamp: timestamp,
            docName: docName,
            reason: reason,
            status: status,
            source: 'spreadsheet',
            // Add Drive file details if found
            fileId: driveFile ? driveFile.fileId : null,
            link: driveFile ? driveFile.link : null,
            downloadLink: driveFile ? driveFile.downloadLink : null,
            fileName: driveFile ? driveFile.fileName : null,
            fileSize: driveFile ? driveFile.fileSize : null,
            lastModified: driveFile ? driveFile.lastModified : null,
            hasFile: !!driveFile
          };
        });
        
        approvedRequests.push(...spreadsheetApproved);
      }
    }

    // Get additional documents from employee's Drive Documents folder if empId is provided
    if (empId) {
      try {
        const driveDocuments = getDocumentsFromEmployeeDrive(empId);
        // Only add Drive documents that don't match any spreadsheet entries
        const unmatchedDriveDocuments = driveDocuments.filter(driveDoc => {
          return !approvedRequests.some(spreadsheetDoc => 
            spreadsheetDoc.source === 'spreadsheet' && 
            spreadsheetDoc.hasFile &&
            spreadsheetDoc.fileId === driveDoc.fileId
          );
        });
        approvedRequests.push(...unmatchedDriveDocuments);
      } catch (error) {
        console.log('Error getting documents from employee Drive:', error.toString());
      }
    }

    // Sort by timestamp (newest first)
    approvedRequests.sort((a, b) => {
      const dateA = new Date(a.timestamp || a.lastModified || 0);
      const dateB = new Date(b.timestamp || b.lastModified || 0);
      return dateB - dateA;
    });

    return ContentService.createTextOutput(JSON.stringify({ 
      data: approvedRequests,
      message: `Found ${approvedRequests.length} approved documents for employee ${empId || 'unknown'}`
    }))
      .setMimeType(ContentService.MimeType.JSON);
      
  } catch (error) {
    console.error('Error getting approved docs:', error);
    return ContentService.createTextOutput(JSON.stringify({
      error: 'Failed to get approved documents: ' + error.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

// Helper function to find matching Drive file for approved spreadsheet document
function findMatchingDriveFile(empId, docName, timestamp) {
  try {
    console.log(`Searching for Drive file matching: ${docName} for employee: ${empId}`);
    
    let documentsFolder = null;
    
    // Method 1: Try with DRIVE_ROOT
    try {
      const root = DriveApp.getFolderById(DRIVE_ROOT);
      const path = ['Employees', empId, 'Documents'];
      documentsFolder = traversePath(root, path);
    } catch (error) {
      console.log('DRIVE_ROOT method failed for finding matching file:', error.toString());
    }
    
    // Method 2: Search for Employees folder and navigate
    if (!documentsFolder) {
      try {
        const employeesFolders = DriveApp.getFoldersByName('Employees');
        if (employeesFolders.hasNext()) {
          const employeesFolder = employeesFolders.next();
          const empFolders = employeesFolder.getFoldersByName(empId);
          if (empFolders.hasNext()) {
            const empFolder = empFolders.next();
            const docsFolders = empFolder.getFoldersByName('Documents');
            if (docsFolders.hasNext()) {
              documentsFolder = docsFolders.next();
            }
          }
        }
      } catch (error) {
        console.log('Search method failed for finding matching file:', error.toString());
      }
    }
    
    if (!documentsFolder) {
      console.log('No Documents folder found for employee:', empId);
      return null;
    }

    // Search for files that match the document name
    const files = documentsFolder.getFiles();
    const docNameLower = docName.toLowerCase();
    
    // Extract date from timestamp for matching
    let requestDate = null;
    if (timestamp) {
      try {
        requestDate = new Date(timestamp);
      } catch (e) {
        console.log('Could not parse timestamp:', timestamp);
      }
    }
    
    const potentialMatches = [];
    
    while (files.hasNext()) {
      const file = files.next();
      const fileName = file.getName();
      const fileNameLower = fileName.toLowerCase();
      
      // Check if filename contains the document name
      if (fileNameLower.includes(docNameLower) || 
          docNameLower.includes(fileNameLower.replace(/\.(pdf|doc|docx)$/i, ''))) {
        
        const lastModified = file.getLastUpdated();
        let dateScore = 0;
        
        // Calculate date proximity score if we have a request timestamp
        if (requestDate) {
          const timeDiff = Math.abs(lastModified.getTime() - requestDate.getTime());
          const daysDiff = timeDiff / (1000 * 60 * 60 * 24);
          
          // Files within 30 days get higher scores, exponentially decreasing
          if (daysDiff <= 30) {
            dateScore = Math.max(0, 100 - (daysDiff * 3));
          }
        }
        
        // Calculate name similarity score
        let nameScore = 0;
        if (fileNameLower.includes(docNameLower)) {
          nameScore = 50;
        }
        if (docNameLower.includes(fileNameLower.replace(/\.(pdf|doc|docx)$/i, ''))) {
          nameScore = Math.max(nameScore, 40);
        }
        
        // Boost score for exact matches
        if (fileNameLower.replace(/\.(pdf|doc|docx)$/i, '') === docNameLower) {
          nameScore = 100;
        }
        
        const totalScore = nameScore + dateScore;
        
        potentialMatches.push({
          file: file,
          fileName: fileName,
          lastModified: lastModified,
          nameScore: nameScore,
          dateScore: dateScore,
          totalScore: totalScore
        });
      }
    }
    
    // Sort by total score (highest first)
    potentialMatches.sort((a, b) => b.totalScore - a.totalScore);
    
    if (potentialMatches.length > 0) {
      const bestMatch = potentialMatches[0];
      const file = bestMatch.file;
      
      console.log(`Found matching file: ${bestMatch.fileName} (score: ${bestMatch.totalScore})`);
      
      return {
        fileId: file.getId(),
        fileName: bestMatch.fileName,
        link: `https://drive.google.com/file/d/${file.getId()}/view`,
        downloadLink: makeDownloadLink(file.getId()),
        fileSize: file.getSize(),
        lastModified: bestMatch.lastModified.toISOString(),
        matchScore: bestMatch.totalScore
      };
    }
    
    console.log(`No matching file found for: ${docName}`);
    return null;
    
  } catch (error) {
    console.error('Error finding matching Drive file:', error);
    return null;
  }
}

// Updated helper function to get documents from employee's Drive Documents folder
function getDocumentsFromEmployeeDrive(empId) {
  try {
    console.log('Getting documents from employee Drive folder for:', empId);
    
    let documentsFolder = null;
    
    // Method 1: Try with DRIVE_ROOT
    try {
      const root = DriveApp.getFolderById(DRIVE_ROOT);
      const path = ['Employees', empId, 'Documents'];
      documentsFolder = traversePath(root, path);
      
      if (documentsFolder) {
        console.log('Found employee Documents folder with DRIVE_ROOT method');
      }
    } catch (error) {
      console.log('DRIVE_ROOT method failed for documents:', error.toString());
    }
    
    // Method 2: Search for Employees folder and navigate to employee's Documents
    if (!documentsFolder) {
      try {
        const employeesFolders = DriveApp.getFoldersByName('Employees');
        if (employeesFolders.hasNext()) {
          const employeesFolder = employeesFolders.next();
          const empFolders = employeesFolder.getFoldersByName(empId);
          if (empFolders.hasNext()) {
            const empFolder = empFolders.next();
            const docsFolders = empFolder.getFoldersByName('Documents');
            if (docsFolders.hasNext()) {
              documentsFolder = docsFolders.next();
              console.log('Found employee Documents folder with search method');
            }
          }
        }
      } catch (error) {
        console.log('Search method failed for documents:', error.toString());
      }
    }
    
    if (!documentsFolder) {
      console.log('No Documents folder found for employee:', empId);
      return [];
    }

    return getDocumentsFromDriveFolder(documentsFolder, empId);
    
  } catch (error) {
    console.error('Error getting documents from employee Drive:', error);
    return [];
  }
}

// Helper function to get documents from Drive/Employees/[empId]/Documents (legacy function - kept for compatibility)
function getDocumentsFromDrive(empId) {
  return getDocumentsFromEmployeeDrive(empId);
}

// Helper function to extract documents from a Drive Documents folder
function getDocumentsFromDriveFolder(folder, empId) {
  try {
    const files = folder.getFiles();
    const documents = [];
    
    while (files.hasNext()) {
      const file = files.next();
      const name = file.getName();
      const lastModified = file.getLastUpdated();
      
      // Include document files
      if (name.toLowerCase().endsWith('.pdf') || 
          name.toLowerCase().endsWith('.doc') || 
          name.toLowerCase().endsWith('.docx') ||
          name.toLowerCase().includes('certificate') ||
          name.toLowerCase().includes('document')) {
        
        documents.push({
          empId: empId,
          empName: '', // Not available from Drive
          docName: name,
          reason: 'Document from Drive',
          timestamp: lastModified,
          status: 'Approved',
          fileId: file.getId(),
          link: `https://drive.google.com/file/d/${file.getId()}/view`,
          downloadLink: makeDownloadLink(file.getId()),
          source: 'drive'
        });
      }
    }
    
    // Sort by date (newest first)
    documents.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    
    console.log(`Found ${documents.length} documents in Drive folder for employee ${empId}`);
    return documents;
    
  } catch (error) {
    console.error('Error processing documents folder:', error);
    return [];
  }
}

// ✅ Get pending requests
function getPendingDocs(e) {
  try {
    const spreadsheetId = getSpreadsheetId(e);
    if (!spreadsheetId) {
      return ContentService.createTextOutput(JSON.stringify({
        error: 'Missing spreadsheetId parameter'
      })).setMimeType(ContentService.MimeType.JSON);
    }

    console.log('Getting pending docs from spreadsheet:', spreadsheetId);
    
    const ss = SpreadsheetApp.openById(spreadsheetId);
    const sheet = ss.getSheetByName(REQUEST_SHEET);
    
    if (!sheet) {
      return ContentService.createTextOutput(JSON.stringify({ data: [] }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    
    const data = sheet.getDataRange().getValues();
    if (data.length <= 1) {
      return ContentService.createTextOutput(JSON.stringify({ data: [] }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    
    const rows = data.slice(1); // Skip header row

    const filtered = rows.filter(row =>
      (!row[3] || row[3].toString().toLowerCase() === 'pending') // STATUS column
    ).map(row => ({
      timestamp: row[0],    // TIME_STAMP
      docName: row[1],      // DOCUMENT_NAME
      reason: row[2],       // REASON
      status: row[3] || 'Pending' // STATUS
    }));

    return ContentService.createTextOutput(JSON.stringify({ data: filtered }))
      .setMimeType(ContentService.MimeType.JSON);
      
  } catch (error) {
    console.error('Error getting pending docs:', error);
    return ContentService.createTextOutput(JSON.stringify({
      error: 'Failed to get pending documents: ' + error.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

// ✅ Get full history (all requests)
function getHistory(e) {
  try {
    const spreadsheetId = getSpreadsheetId(e);
    if (!spreadsheetId) {
      return ContentService.createTextOutput(JSON.stringify({
        error: 'Missing spreadsheetId parameter'
      })).setMimeType(ContentService.MimeType.JSON);
    }

    console.log('Getting history from spreadsheet:', spreadsheetId);
    
    const ss = SpreadsheetApp.openById(spreadsheetId);
    const sheet = ss.getSheetByName(REQUEST_SHEET);
    
    if (!sheet) {
      return ContentService.createTextOutput(JSON.stringify({ data: [] }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    
    const data = sheet.getDataRange().getValues();
    if (data.length <= 1) {
      return ContentService.createTextOutput(JSON.stringify({ data: [] }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    
    const rows = data.slice(1); // Skip header row

    const filtered = rows.map(row => ({
      timestamp: row[0],    // TIME_STAMP
      docName: row[1],      // DOCUMENT_NAME
      reason: row[2],       // REASON
      status: row[3] || 'Pending' // STATUS
    }));

    return ContentService.createTextOutput(JSON.stringify({ data: filtered }))
      .setMimeType(ContentService.MimeType.JSON);
      
  } catch (error) {
    console.error('Error getting history:', error);
    return ContentService.createTextOutput(JSON.stringify({
      error: 'Failed to get history: ' + error.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

// ✅ Fetch last 6 months payslips from employee's Drive folder, ordered by date (latest first)
function getPayslips(e) {
  try {
    console.log('getPayslips called - fetching from employee Drive folder');
    
    const spreadsheetId = getSpreadsheetId(e);
    const empId = e.parameter.empId;
    
    if (!spreadsheetId) {
      return ContentService.createTextOutput(JSON.stringify({
        error: 'Missing spreadsheetId parameter'
      })).setMimeType(ContentService.MimeType.JSON);
    }
    
    if (!empId) {
      return ContentService.createTextOutput(JSON.stringify({
        error: 'Missing empId parameter. Please ensure empId is provided from localStorage.'
      })).setMimeType(ContentService.MimeType.JSON);
    }

    console.log('Fetching payslips for employee:', empId);

    // Calculate date range for last 6 months
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    console.log('Filtering payslips from:', sixMonthsAgo.toISOString());

    const payslips = [];

    try {
      // Find employee's Payslips folder: Drive/Employees/{empId}/Payslips
      let payslipsFolder = null;
      
      // Method 1: Try with DRIVE_ROOT
      try {
        const root = DriveApp.getFolderById(DRIVE_ROOT);
        const path = ['Employees', empId, 'Payslips'];
        payslipsFolder = traversePath(root, path);
        
        if (payslipsFolder) {
          console.log('Found employee Payslips folder with DRIVE_ROOT method');
        }
      } catch (error) {
        console.log('DRIVE_ROOT method failed for payslips:', error.toString());
      }

      // Method 2: Search for Employees folder and navigate to employee's Payslips
      if (!payslipsFolder) {
        try {
          const employeesFolders = DriveApp.getFoldersByName('Employees');
          if (employeesFolders.hasNext()) {
            const employeesFolder = employeesFolders.next();
            const empFolders = employeesFolder.getFoldersByName(empId);
            if (empFolders.hasNext()) {
              const empFolder = empFolders.next();
              const payslipsFolders = empFolder.getFoldersByName('Payslips');
              if (payslipsFolders.hasNext()) {
                payslipsFolder = payslipsFolders.next();
                console.log('Found employee Payslips folder with search method');
              }
            }
          }
        } catch (error) {
          console.log('Search method failed for payslips:', error.toString());
        }
      }

      if (!payslipsFolder) {
        return ContentService.createTextOutput(JSON.stringify({ 
          data: [],
          message: `No Payslips folder found for employee ${empId}. Please create the folder structure: Drive/Employees/${empId}/Payslips`
        })).setMimeType(ContentService.MimeType.JSON);
      }

      // Get all files from the employee's Payslips folder
      const files = payslipsFolder.getFiles();
      
      while (files.hasNext()) {
        const file = files.next();
        const fileName = file.getName();
        const lastModified = file.getLastUpdated();
        const fileSize = file.getSize();
        
        // Filter for payslip files (PDF, DOC, DOCX) from the last 6 months
        if ((fileName.toLowerCase().endsWith('.pdf') || 
             fileName.toLowerCase().endsWith('.doc') || 
             fileName.toLowerCase().endsWith('.docx'))) {
          
          // Check if file is from last 6 months
          if (lastModified >= sixMonthsAgo) {
            // Extract month/year from filename if possible
            const monthYearMatch = fileName.match(/(\w+[\s_-]?\d{4}|\d{4}[\s_-]?\w+|\d{1,2}[\s_-]\d{4})/i);
            const monthYear = monthYearMatch ? monthYearMatch[0] : 'Unknown';
            
            payslips.push({
              date: lastModified.toISOString().split('T')[0], // YYYY-MM-DD format
              name: fileName,
              monthYear: monthYear,
              employeeName: empId, // Use empId as employee identifier
              link: `https://drive.google.com/file/d/${file.getId()}/view`,
              downloadLink: `https://drive.google.com/uc?export=download&id=${file.getId()}`,
              fileId: file.getId(),
              fileSize: fileSize,
              lastModified: lastModified.toISOString(),
              timestamp: lastModified.getTime() // For sorting
            });
          }
        }
      }

      // Sort by date (latest first)
      payslips.sort((a, b) => b.timestamp - a.timestamp);
      
      // Remove timestamp field before returning
      const finalPayslips = payslips.map(({ timestamp, ...payslip }) => payslip);
      
      console.log(`Found ${finalPayslips.length} payslips for employee ${empId} from last 6 months`);
      
      return ContentService.createTextOutput(JSON.stringify({ 
        data: finalPayslips,
        message: `Found ${finalPayslips.length} payslips for employee ${empId} from the last 6 months`
      })).setMimeType(ContentService.MimeType.JSON);

    } catch (driveError) {
      console.error('Error accessing employee Drive folder:', driveError);
      return ContentService.createTextOutput(JSON.stringify({
        error: 'Failed to access employee Drive folder: ' + driveError.toString(),
        message: `Please ensure the folder structure exists: Drive/Employees/${empId}/Payslips`
      })).setMimeType(ContentService.MimeType.JSON);
    }
      
  } catch (error) {
    console.error('Error getting payslips:', error);
    return ContentService.createTextOutput(JSON.stringify({
      error: 'Failed to get payslips: ' + error.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

// Helper function to create download link for Google Drive files
function makeDownloadLink(fileId) {
  return `https://drive.google.com/uc?export=download&id=${fileId}`;
}

// Helper function to traverse folder path
function traversePath(startFolder, pathArray) {
  try {
    let currentFolder = startFolder;
    
    for (const folderName of pathArray) {
      const subFolders = currentFolder.getFoldersByName(folderName);
      if (subFolders.hasNext()) {
        currentFolder = subFolders.next();
      } else {
        console.log(`Folder '${folderName}' not found in path`);
        return null;
      }
    }
    
    return currentFolder;
  } catch (error) {
    console.error('Error traversing path:', error);
    return null;
  }
}

// Simplified helper functions
function normalizeId(id) {
  return String(id).trim().replace(/^0+/, '') || '0';
}

// Handle OPTIONS requests for CORS preflight
function doOptions(e) {
  return ContentService.createTextOutput('')
    .setMimeType(ContentService.MimeType.TEXT);
}
