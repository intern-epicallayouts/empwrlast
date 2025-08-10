import React, { useEffect, useState, useRef } from 'react';  // added useRef
// Notification trigger URL (same as Ticket)
const Notify = "https://script.google.com/macros/s/AKfycby8nB0QqveTNZu7yXxjfxISe8HbdspNXAQVdSvNoqXUTwR1aM9su7GB3DO6qzV9riOm/exec";

// JSONP request helper (same as Ticket)
function jsonpRequest(url: string) {
  return new Promise((resolve, reject) => {
    const cbName = `cb_${Date.now()}`;
    (window as any)[cbName] = (data: any) => {
      delete (window as any)[cbName];
      document.body.removeChild(script);
      resolve(data);
    };
    const script = document.createElement("script");
    script.src = `${url}&callback=${cbName}`;
    script.onerror = (err) => {
      reject(err);
    };
    document.body.appendChild(script);
  });
}

// Notification trigger function (same as Ticket)
const triggerNotification = async ({
  role,
  requestType,
  empId,
  action = "unseen",
}) => {
  try {
    const params = new URLSearchParams({
      role,
      actionType: "autoadd",
      requestType,
      empId,
      date: new Date().toLocaleString(),
      action,
    });
    const notifUrl = `${Notify}?${params.toString()}`;
    await jsonpRequest(notifUrl);
  } catch (err) {
    console.error("Failed to trigger notification:", err);
  }
};
import { useNavigate } from 'react-router-dom';
import Calendar from 'react-calendar';
import 'react-calendar/dist/Calendar.css';
import { ArrowLeft, Bell, Home, User, UserCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import RequireLogin from '@/components/ui/RequireLogin';
import NotAuthorized from './NotAuthorized';

const WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbwiM7SKXbTc0EYAqDqUjRrwzJq8c2_8gYVd_tOi85TV1TRlqSxYI7x91YG4gHt65d5HWw/exec';

const HOLIDAYS_URL = 'https://script.google.com/macros/s/AKfycbzjcXK9olWAHt1y9LCR4h63q9TzRttOHStTCq9wVAbwRSJWyfRpib1Wa-gnayKaMZIG/exec';

// Function to get sheet ID from localStorage
const getSheetId = () => {
  try {
    return localStorage.getItem('spreadsheetId') || '';
  } catch (error) {
    console.error('Error accessing localStorage:', error);
    return '';
  }
};

// Format date function - same as Dashboard
const formatDateForHolidays = (dateStr: string) => {
  if (!dateStr) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  
  if (dateStr.includes('T')) {
    const date = new Date(dateStr);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  
  const date = new Date(dateStr);
  if (!isNaN(date.getTime())) {
    return date.toISOString().split('T')[0];
  }
  return dateStr;
};

// Helper function to format date for display
const formatDate = (dateString: string) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
};

type LeaveEntry = {
  timestamp: string;
  leaveType?: string;
  leavetype?: string; // Backend returns lowercase keys
  fromDate?: string;
  fromdate?: string; // Backend returns lowercase keys
  toDate?: string;
  todate?: string; // Backend returns lowercase keys
  reason: string;
  dayType?: string;
  daytype?: string; // Backend returns lowercase keys
  status: string;
};

const initialBalance = {
  sick: { name: 'Sick Leave', total: 0, used: 0 },
  casual: { name: 'Casual Leave', total: 0, used: 0 },
  annual: { name: 'Earned Leave', total: 0, used: 0 },
  compensation: { name: 'Compensation Leave', total: 0, used: 0 },
};

const LeaveManagement = () => {
  if (!localStorage.getItem('userEmail')) {
    return <RequireLogin />;
  }
  const userRole = localStorage.getItem('userRole');
  if (userRole !== 'employee') {
    return <NotAuthorized />;
  }
  // State for public holidays
  const [publicHolidays, setPublicHolidays] = useState<{ date: string; name: string }[]>([]);
  const [holidaysLoading, setHolidaysLoading] = useState(false);
  const [currentViewMonth, setCurrentViewMonth] = useState(new Date().getMonth() + 1);
  const [currentViewYear, setCurrentViewYear] = useState(new Date().getFullYear());
  
  // Fetch holidays for a given month and year - same as Dashboard
  const fetchHolidaysForMonth = (month: number, year: number) => {
    setHolidaysLoading(true);
    setCurrentViewMonth(month);
    setCurrentViewYear(year);
    fetch(`${HOLIDAYS_URL}?action=getHolidays`)
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          const holidays = data.map((h: any) => ({
            date: h.date || h.Date,
            name: h.title || h.Title,
            category: h.category || h.Category,
          }));
          setPublicHolidays(holidays);
        }
        setHolidaysLoading(false);
      })
      .catch(() => { setHolidaysLoading(false); });
  };

  // Initial fetch for current month
  useEffect(() => {
    const today = new Date();
    fetchHolidaysForMonth(today.getMonth() + 1, today.getFullYear());
  }, []);
  const navigate = useNavigate();

  // State for form
  const [leaveType, setLeaveType] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [reason, setReason] = useState('');
  const [stepTwo, setStepTwo] = useState(false);
  const [dayType, setDayType] = useState<'Half Day' | 'Full Day' | ''>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  

  // Data state
  const [history, setHistory] = useState<LeaveEntry[]>([]);
  const [balance, setBalance] = useState(initialBalance);
  const [balanceLoading, setBalanceLoading] = useState(true);

  // Profile dropdown state + ref for outside click detection
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setShowProfileMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Function to check and apply automatic leave updates
  const checkAndApplyLeaveUpdates = async () => {
    const sheetId = getSheetId();
    if (!sheetId) return;

    try {
      const callbackName = 'leaveUpdateCallback_' + Date.now();
      const url = `${WEB_APP_URL}?sheetId=${sheetId}&action=checkLeaveUpdates&callback=${callbackName}`;
      
      const updateData = await new Promise((resolve, reject) => {
        (window as any)[callbackName] = (data: any) => {
          delete (window as any)[callbackName];
          resolve(data);
        };

        const script = document.createElement('script');
        script.src = url;
        script.onerror = () => {
          delete (window as any)[callbackName];
          reject(new Error('Failed to check leave updates'));
        };
        document.body.appendChild(script);
        
        setTimeout(() => {
          if (document.body.contains(script)) {
            document.body.removeChild(script);
          }
        }, 5000);
      });

      if ((updateData as any)?.updated) {
        console.log('Leave balances updated automatically:', updateData);
      }
    } catch (error) {
      console.error('Error checking leave updates:', error);
    }
  };

  // Function to trigger balance sync
  const syncBalance = async () => {
    const sheetId = getSheetId();
    console.log('Attempting to sync balance with sheetId:', sheetId);
    
    if (!sheetId) {
      console.log('No sheet ID found for sync');
      return;
    }

    try {
      const callbackName = 'syncCallback_' + Date.now();
      const url = `${WEB_APP_URL}?sheetId=${sheetId}&action=syncBalance&callback=${callbackName}`;
      console.log('Sync URL:', url);
      
      // Create a promise that resolves when the callback is called
      const syncData = await new Promise((resolve, reject) => {
        // Set up the callback function
        (window as any)[callbackName] = (data: any) => {
          delete (window as any)[callbackName];
          console.log('Sync response received:', data);
          if (data.success) {
            console.log('Balance synced successfully:', data);
            resolve(data);
          } else {
            console.log('Balance sync had issues but continuing:', data);
            // Still resolve with data if we have leaveBalance, even if sync failed
            if (data.leaveBalance) {
              console.log('Using available balance data despite sync issues');
              resolve(data);
            } else {
              console.error('Balance sync failed:', data);
              reject(new Error(data.error || 'Sync failed'));
            }
          }
        };

        // Create and insert the script tag
        const script = document.createElement('script');
        script.src = url;
        script.onerror = () => {
          delete (window as any)[callbackName];
          console.error('Failed to load sync script');
          reject(new Error('Failed to load sync script'));
        };
        document.body.appendChild(script);
        
        // Clean up the script tag after use
        setTimeout(() => {
          if (document.body.contains(script)) {
            document.body.removeChild(script);
          }
        }, 5000);
      });

      // Update the balance state with synced data
      if (syncData && (syncData as any).leaveBalance) {
        const syncedBalance = (syncData as any).leaveBalance;
        
        // Debug: log all available columns
        console.log('All available balance columns:', Object.keys(syncedBalance));
        console.log('Full synced balance data:', syncedBalance);
        
        // Map the synced balance data to our state structure
        // Handle multiple possible column naming patterns
        const getUsedValue = (leaveType: string) => {
          // Try different possible column names for "used" values
          const possibleUsedColumns = [
            `${leaveType} Used`,           // Standard format: "Casual Used"
            `${leaveType.toUpperCase()}T`, // T format: "CASUALT" 
            `${leaveType.charAt(0).toUpperCase()}${leaveType.slice(1).toLowerCase()}T`, // Mixed case T: "CasualT"
            `${leaveType.charAt(0).toUpperCase()}T`, // Short T: "CT"
            `${leaveType.charAt(0).toUpperCase()}${leaveType.slice(1, 2).toLowerCase()}T`, // Medium T: "CaT"
            // Handle the specific cases we see in logs
            leaveType === 'Casual' ? 'CsT' : null,
            leaveType === 'Sick' ? 'ST' : null, 
            leaveType === 'Earned' ? 'ET' : null,
            leaveType === 'Compensation' ? 'CT' : null,
          ].filter(Boolean);

          for (const columnName of possibleUsedColumns) {
            if (syncedBalance[columnName] !== undefined) {
              console.log(`Found used value for ${leaveType}: ${syncedBalance[columnName]} in column "${columnName}"`);
              return syncedBalance[columnName] || 0;
            }
          }
          
          console.log(`No used column found for ${leaveType}, defaulting to 0`);
          return 0;
        };

        const updatedBalance = {
          sick: { 
            name: 'Sick Leave', 
            total: syncedBalance["Sick"] || 0, 
            used: getUsedValue("Sick")
          },
          casual: { 
            name: 'Casual Leave', 
            total: syncedBalance["Casual"] || 0, 
            used: getUsedValue("Casual")
          },
          annual: { 
            name: 'Earned Leave', 
            total: syncedBalance["Earned"] || 0, 
            used: getUsedValue("Earned")
          },
          compensation: { 
            name: 'Compensation Leave', 
            total: syncedBalance["Compensation"] || 0, 
            used: getUsedValue("Compensation")
          },
        };

        console.log('Updating balance state with synced data:', updatedBalance);
        setBalance(updatedBalance);
      }

    } catch (error) {
      console.error('Error syncing balance:', error);
    }
  };

  const fetchHistory = async () => {
    const sheetId = getSheetId();
    if (!sheetId) {
      console.error('No sheet ID found in localStorage');
      return;
    }

    try {
      // Use JSONP to avoid CORS issues
      const callbackName = 'jsonp_callback_' + Math.round(100000 * Math.random());
      
      const data = await new Promise((resolve, reject) => {
        // Create callback function
        (window as any)[callbackName] = (data: any) => {
          resolve(data);
          // Cleanup
          delete (window as any)[callbackName];
          document.head.removeChild(script);
        };

      // Create script tag
      const script = document.createElement('script');
      script.src = `${WEB_APP_URL}?sheetId=${sheetId}&callback=${callbackName}&showAll=true`;
      script.onerror = () => {
        reject(new Error('JSONP request failed'));
        delete (window as any)[callbackName];
        document.head.removeChild(script);
      };        document.head.appendChild(script);
      });
      
      if ((data as any)?.error) {
        console.error('Backend error:', (data as any).error);
        return;
      }

      const { leaveHistory, leaveBalance } = data as any;

      // Debug: log all the data we received
      console.log('Received leaveHistory:', leaveHistory);
      console.log('Total leave entries:', leaveHistory?.length || 0);
      
      // Log each entry with its status
      if (leaveHistory && Array.isArray(leaveHistory)) {
        leaveHistory.forEach((entry: LeaveEntry, index: number) => {
          console.log(`Entry ${index}:`, {
            type: entry.leavetype || entry.leaveType,
            status: entry.status,
            fromDate: entry.fromdate || entry.fromDate,
            toDate: entry.todate || entry.toDate,
            reason: entry.reason
          });
        });
      }

      // Update balance based on new backend format with dynamic used calculation
      const updatedBalance = {
        sick: { 
          name: 'Sick Leave', 
          total: leaveBalance["Sick"] || 0, 
          used: leaveBalance["Sick Used"] || 0 
        },
        casual: { 
          name: 'Casual Leave', 
          total: leaveBalance["Casual"] || 0, 
          used: leaveBalance["Casual Used"] || 0 
        },
        annual: { 
          name: 'Earned Leave', 
          total: leaveBalance["Earned"] || 0, 
          used: leaveBalance["Earned Used"] || 0 
        },
        compensation: { 
          name: 'Compensation Leave', 
          total: leaveBalance["Compensation"] || 0, 
          used: leaveBalance["Compensation Used"] || 0 
        },
      };

      setBalance(updatedBalance);
      setHistory(leaveHistory || []);
      setBalanceLoading(false);
      
    } catch (error) {
      console.error('Error fetching data:', error);
      setBalanceLoading(false);
    }
  };

  useEffect(() => {
    const initializePage = async () => {
      setBalanceLoading(true);
      setLoading(true);
      // Then sync the balance to ensure accuracy
      await syncBalance();
      // Finally fetch the updated history
      await fetchHistory();
      setLoading(false);
    };
    initializePage();
  }, []);

 const selectedBalance = leaveType === 'unpaid'
  ? { total: Infinity, used: 0 }
  : balance[leaveType as keyof typeof balance] || { total: 0, used: 0 };

  
  // Calculate requested days excluding weekends and holidays
  const calculateRequestedDays = () => {
    if (!fromDate || !toDate) return 0;
    
    const startDate = new Date(fromDate);
    const endDate = new Date(toDate);
    let workingDays = 0;
    
    // Iterate through each day in the range
    for (let currentDate = new Date(startDate); currentDate <= endDate; currentDate.setDate(currentDate.getDate() + 1)) {
      const dayOfWeek = currentDate.getDay(); // 0 = Sunday, 6 = Saturday
      const dateStr = currentDate.toISOString().split('T')[0];
      
      // Skip weekends (Saturday = 6, Sunday = 0)
      if (dayOfWeek === 0 || dayOfWeek === 6) {
        continue;
      }
      
      // Skip public holidays
      const isHoliday = publicHolidays.some(holiday => {
        const holidayDateStr = formatDateForHolidays(holiday.date);
        return holidayDateStr === dateStr;
      });
      
      if (isHoliday) {
        continue;
      }
      
      // This is a working day
      workingDays++;
    }
    
    // For half day, return half of the calculated working days
    if (dayType === 'Half Day') {
      return workingDays / 2;
    }
    
    // For full day, return the calculated working days
    return workingDays;
  };
  
  const requestedDays = calculateRequestedDays();
  const overLimit = leaveType !== 'unpaid' && requestedDays > (selectedBalance.total - selectedBalance.used);

  const handleInitialSubmit = async () => {
    if (!leaveType || !fromDate || !toDate || !reason) {
      alert('⚠️ Please fill all fields');
      return;
    }

    // Check if user has exceeded limit before proceeding
    if (overLimit) {
      alert('❌ Insufficient leave balance. Please check your remaining days.');
      return;
    }

    setStepTwo(true);
  };

  const handleFinalSubmit = async () => {
    const sheetId = getSheetId();
    if (!sheetId) {
      alert('❌ No sheet ID found. Please ensure you are logged in properly.');
      return;
    }

    setIsSubmitting(true);

    try {
      // Convert leave type key to readable format for backend
      const leaveTypeMapping = {
        'sick': 'Sick',
        'casual': 'Casual',
        'annual': 'Earned',
        'compensation': 'Compensation',
        'unpaid': 'Leave Without Pay',
      };

      const mappedLeaveType = leaveTypeMapping[leaveType as keyof typeof leaveTypeMapping] || leaveType;

      // Use hidden iframe for POST to avoid CORS
      const iframe = document.createElement('iframe');
      iframe.style.display = 'none';
      iframe.name = 'hidden-iframe';
      document.body.appendChild(iframe);

      const form = document.createElement('form');
      form.method = 'POST';
      form.action = `${WEB_APP_URL}?sheetId=${sheetId}`;
      form.target = 'hidden-iframe';
      form.style.display = 'none';

      // Add form data with proper leave type mapping
      const formData = {
        leaveType: mappedLeaveType,
        fromDate,
        toDate,
        reason,
        dayType
      };

      Object.entries(formData).forEach(([key, value]) => {
        const input = document.createElement('input');
        input.name = key;
        input.value = value;
        form.appendChild(input);
      });

      document.body.appendChild(form);

      // Add success handler for iframe
      iframe.onload = async () => {
        try {
          // Clean up
          setTimeout(() => {
            if (document.body.contains(form)) document.body.removeChild(form);
            if (document.body.contains(iframe)) document.body.removeChild(iframe);
          }, 1000);

          // Show success message
          alert('✅ Leave request submitted successfully!');

          // Increment LEAVE count in ADMIN_COUNT using JSONP
          const adminCountSheetId = '1WGvnJUF5n1ZoKHk5y8DzztYSuKhuNJBb-mquGwiRZ1w';
          const callbackName = 'incrementCallback_' + Date.now();
          const incrementUrl = `https://script.google.com/macros/s/AKfycbwfusT-gFYnKB-njTy4YJqWeq9wdPiDigYcfdxdneongKxjs6E6yPjVls_XK8rLfz7w/exec?action=increment&sheetId=${adminCountSheetId}&type=LEAVE&callback=${callbackName}`;
          await new Promise((resolve, reject) => {
            (window as any)[callbackName] = (data: any) => {
              delete (window as any)[callbackName];
              resolve(data);
            };
            const script = document.createElement('script');
            script.src = incrementUrl;
            script.onerror = (err) => {
              delete (window as any)[callbackName];
              reject(err);
            };
            document.body.appendChild(script);
          });

          // Trigger notification after successful leave application
          const empId = localStorage.getItem('userId') || '';
          await triggerNotification({
            role: 'employee',
            requestType: 'Leave',
            empId,
          });

          // Reset form
          setLeaveType('');
          setFromDate('');
          setToDate('');
          setReason('');
          setDayType('');
          setStepTwo(false);
          setIsSubmitting(false);

          // Refresh data to show new request
          fetchHistory();
        } catch (cleanupError) {
          console.log('Cleanup completed');
          setIsSubmitting(false);
        }
      };

      form.submit();

    } catch (err) {
      console.error('Submit error:', err);
      alert('❌ Failed to submit: ' + (err as Error).message);
      setIsSubmitting(false);
    }
  };

  // Helper function for tile styling (used in original calendar logic)
  const tileClassName = ({ date, view }: { date: Date; view: string }) => {
    if (view !== 'month') return '';
    const dateStr = date.toISOString().split('T')[0];

    // Public holidays from backend get a darker green
    if (publicHolidays.some(h => h.date === dateStr)) return 'bg-green-200 text-green-800 font-semibold rounded-full';

    // Check for approved leaves - show all approved leaves in light green
    for (const entry of history) {
      // Only show approved leaves on calendar
      const status = entry.status?.toLowerCase();
      if (status !== 'approved') continue;
      const type = (entry.leavetype || entry.leaveType)?.toLowerCase?.();
      if (!type) continue;
      const leaveDates = [];
      const startDate = new Date(entry.fromdate || entry.fromDate || '');
      const endDate = new Date(entry.todate || entry.toDate || '');
      
      for (let currentDate = new Date(startDate); currentDate <= endDate; currentDate.setDate(currentDate.getDate() + 1)) {
        leaveDates.push(new Date(currentDate).toISOString().split('T')[0]);
      }
      
      // If this date is part of an approved leave, show it in light green
      if (leaveDates.includes(dateStr)) {
        return 'bg-green-100 text-green-800';
      }
    }
    return '';
  };

  if (loading) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-white space-y-4">
      <div className="w-12 h-12 border-4 border-green-500 border-t-transparent rounded-full animate-spin"></div>
      <p className="text-gray-600 text-sm">Loading Leave Request...</p>
    </div>
  );
}



  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200 px-6 py-4 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <img src="/logos.png" alt="Logo" className="h-10 w-auto object-contain" />
          <div>
            <p className="text-lg font-bold text-green-700 leading-none">EPICAL LAYOUTS PVT LTD</p>
            <p className="text-base font-semibold text-gray-600">Leave Request</p>
          </div>
        </div>
        <div className="flex items-center space-x-6">
          <span className="text-lg font-bold text-green-700">EMPWR</span>
          <button
  onClick={() => navigate('/notifications')}
  className="relative text-green-800 hover:text-green-900"
>
  <Bell className="h-5 w-5" />
</button>


          {/* Profile dropdown with click toggle */}
          <div className="relative" ref={profileRef}>
            <button
              onClick={() => setShowProfileMenu(prev => !prev)}
              className="w-10 h-10 flex items-center justify-center hover:bg-green-100 rounded-full"
              aria-haspopup="true"
              aria-expanded={showProfileMenu}
              aria-label="User profile menu"
            >
              <User className="w-5 h-5 text-green-700" />
            </button>
            {showProfileMenu && (
              <div className="absolute right-0 mt-2 w-44 bg-white shadow-lg rounded-lg z-50">
                <button
                  onClick={() => {
                    setShowProfileMenu(false);
                    navigate('/profile');
                  }}
                  className="w-full px-4 py-2 text-left text-gray-800 hover:bg-green-50 flex items-center gap-2"
                >
                  <UserCircle className="w-4 h-4 text-green-600" /> View Profile
                </button>
              </div>
            )}
          </div>

          <button
            onClick={() => navigate('/dashboard')}
            className="text-green-700 hover:bg-green-100 p-2 rounded-full transition"
            aria-label="Dashboard"
          >
            <Home className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Leave Summary */}
      <div className="max-w-7xl mx-auto px-4 py-6 grid grid-cols-1 md:grid-cols-4 gap-6">
        {balanceLoading
          ? Array(4).fill(0).map((_, idx) => (
              <Card key={idx} className="bg-white shadow-lg rounded-xl">
                <CardContent className="p-5">
                  <div className="h-6 w-32 bg-gray-200 rounded animate-pulse mb-3" />
                  <div className="relative w-full h-3 rounded-full bg-gray-200 overflow-hidden mb-3">
                    <div className="absolute top-0 left-0 h-full bg-gray-300 animate-pulse w-full" />
                  </div>
                  <div className="mt-3 flex justify-between text-sm font-medium">
                    <span className="h-4 w-16 bg-gray-200 rounded animate-pulse" />
                    <span className="h-4 w-16 bg-gray-200 rounded animate-pulse" />
                  </div>
                </CardContent>
              </Card>
            ))
          : Object.entries(balance).map(([key, b]) => {
              const remaining = b.total - b.used;
              const usedPercent = (b.used / b.total) * 100;
              
              // Special handling for compensation leave
              if (key === 'compensation') {
                return (
                  <Card key={key} className="bg-white shadow-lg rounded-xl">
                    <CardContent className="p-5">
                      <h2 className="text-lg font-semibold text-black mb-3">{b.name}</h2>
                      <div className="relative w-full h-3 rounded-full bg-gray-200 overflow-hidden">
                        <div
                          className="absolute top-0 left-0 h-full transition-all duration-500"
                          style={{ 
                            width: '100%',
                            backgroundColor: remaining > 0 ? '#10b981' : '#ffffff'
                          }}
                        />
                      </div>
                      <div className="mt-3 flex justify-center text-sm font-medium">
                        <span className="text-red-600">Remaining: {remaining}</span>
                      </div>
                    </CardContent>
                  </Card>
                );
              }
              
              // Default handling for other leave types
              return (
                <Card key={key} className="bg-white shadow-lg rounded-xl">
                  <CardContent className="p-5">
                    <h2 className="text-lg font-semibold text-black mb-3">{b.name}</h2>
                    <div className="relative w-full h-3 rounded-full bg-gray-200 overflow-hidden">
                      <div
                        className="absolute top-0 left-0 h-full bg-green-500 transition-all duration-500"
                        style={{ width: `${Math.min(usedPercent, 100)}%` }}
                      />
                    </div>
                    <div className="mt-3 flex justify-between text-sm font-medium">
                      <span className="text-gray-700">Used: {b.used}</span>
                      <span className="text-red-600">Remaining: {remaining}</span>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
      </div>


      {/* Form + Calendar */}
      <div className="max-w-7xl mx-auto px-4 py-4 grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Form */}
        <Card className="shadow-md">
          <CardHeader><CardTitle>Apply for Leave</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <Select value={leaveType} onValueChange={setLeaveType}>
              <SelectTrigger><SelectValue placeholder="Choose leave type" /></SelectTrigger>
              <SelectContent>
                <>
                {Object.entries(balance).map(([key, b]) => (
                  <SelectItem key={key} value={key}>{b.name}</SelectItem>
                ))}
                <SelectItem value="unpaid">Leave Without Pay</SelectItem>
              </>
              </SelectContent>
            </Select>
            <div className="grid grid-cols-2 gap-4">
              <Input 
                type="date" 
                value={fromDate} 
                onChange={(e) => {
                  const selectedFromDate = e.target.value;
                  setFromDate(selectedFromDate);
                  if (selectedFromDate) {
                    const nextDay = new Date(selectedFromDate);
                    nextDay.setDate(nextDay.getDate() + 1);
                    const nextDayStr = nextDay.toISOString().split('T')[0];
                    if (!toDate || toDate < selectedFromDate) {
                      setToDate(nextDayStr);
                    }
                  }
                }} 
              />
              <Input 
                type="date" 
                value={toDate} 
                onChange={(e) => setToDate(e.target.value)}
                min={fromDate || undefined}
              />
            </div>
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason for leave..." />
            {leaveType && fromDate && toDate && (
              <div className="bg-gray-50 p-3 rounded-lg text-sm">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-gray-600">Leave Days Requested:</span>
                  <span className="font-semibold">
                    {dayType === 'Half Day' ? `${requestedDays} days` : `${requestedDays} day${requestedDays !== 1 ? 's' : ''}`}
                  </span>
                </div>
                {overLimit && (
                  <div className="text-red-600 text-xs font-medium">
                    ⚠️ Insufficient balance. You need {requestedDays - (selectedBalance.total - selectedBalance.used)} more days.
                  </div>
                )}
              </div>
            )}
            {!stepTwo ? (
              <Button 
                className="w-full bg-green-600 text-white" 
                onClick={handleInitialSubmit} 
                disabled={overLimit || isSubmitting}
              >
                {isSubmitting ? 'Processing...' : 'Submit Leave Request'}
              </Button>
            ) : (
              <div className="space-y-4">
                <p className="text-sm font-semibold">Select Day Type:</p>
                <div className="flex gap-4">
                  <Button 
                    variant={dayType === 'Full Day' ? 'default' : 'outline'} 
                    onClick={() => setDayType('Full Day')}
                    disabled={isSubmitting}
                    className="flex-1"
                  >
                    Full Day
                  </Button>
                  <Button 
                    variant={dayType === 'Half Day' ? 'default' : 'outline'} 
                    onClick={() => setDayType('Half Day')}
                    disabled={isSubmitting}
                    className="flex-1"
                  >
                    Half Day
                  </Button>
                </div>
                {dayType && (
                  <div className="flex gap-4 mt-4">
                    <Button 
                      className="bg-green-600 text-white w-full" 
                      onClick={handleFinalSubmit}
                      disabled={isSubmitting}
                    >
                      {isSubmitting ? 'Submitting...' : 'Final Submit'}
                    </Button>
                    <Button 
                      variant="outline" 
                      className="w-full" 
                      onClick={() => { setStepTwo(false); setDayType(''); }}
                      disabled={isSubmitting}
                    >
                      Cancel
                    </Button>
                  </div>
                )}
              </div>
            )}
            {overLimit && <p className="text-red-600 text-sm">Exceeded leave balance.</p>}
          </CardContent>
        </Card>

        {/* Calendar */}
        <Card className="shadow-md">
          <CardHeader><CardTitle>Leave Calendar</CardTitle></CardHeader>
          <CardContent>
            <div className="react-calendar-wrapper rounded-xl overflow-hidden relative">
              {holidaysLoading && (
                <div className="absolute inset-0 bg-white bg-opacity-70 flex items-center justify-center z-10">
                  <span className="text-sm text-gray-600 font-medium">Loading...</span>
                </div>
              )}
              <Calendar
                tileClassName={({ date, view }) => {
                  if (view !== 'month') return '';
                  const year = date.getFullYear();
                  const month = String(date.getMonth() + 1).padStart(2, '0');
                  const day = String(date.getDate()).padStart(2, '0');
                  const dateStr = `${year}-${month}-${day}`;
                  
                  // Check for holidays using the same logic as Dashboard
                  const isHoliday = publicHolidays.some((holiday) => {
                    const formattedHolidayDate = formatDateForHolidays(holiday.date);
                    return formattedHolidayDate === dateStr;
                  });
                  
                  if (isHoliday) {
                    return 'bg-green-200 text-green-800 font-semibold rounded-full';
                  }

                  // Check for approved leaves - show all approved leaves in light green
                  for (const entry of history) {
                    // Only show approved leaves on calendar
                    const status = entry.status?.toLowerCase();
                    if (status !== 'approved') continue;
                    const type = (entry.leavetype || entry.leaveType)?.toLowerCase?.();
                    if (!type) continue;
                    const leaveDates = [];
                    const startDate = new Date(entry.fromdate || entry.fromDate || '');
                    const endDate = new Date(entry.todate || entry.toDate || '');
                    
                    for (let currentDate = new Date(startDate); currentDate <= endDate; currentDate.setDate(currentDate.getDate() + 1)) {
                      leaveDates.push(new Date(currentDate).toISOString().split('T')[0]);
                    }
                    
                    // If this date is part of an approved leave, show it in light green
                    if (leaveDates.includes(dateStr)) {
                      return 'bg-green-100 text-green-800';
                    }
                  }
                  return '';
                }}
                className="rounded-xl w-full mb-4"
                onActiveStartDateChange={({ activeStartDate }) => {
                  if (activeStartDate) {
                    fetchHolidaysForMonth(activeStartDate.getMonth() + 1, activeStartDate.getFullYear());
                  }
                }}
              />
            </div>
            
            {/* Legend */}
            <div className="flex items-center justify-center mb-4 gap-6">
              <div className="flex items-center gap-2 text-sm">
                <div className="w-4 h-4 bg-green-200 rounded-full border"></div>
                <span className="text-gray-600">Company Holidays</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <div className="w-4 h-4 bg-green-100 rounded-full border"></div>
                <span className="text-gray-600">Approved Leaves</span>
              </div>
            </div>
            
            {/* Holidays for current month - Horizontal scrollable boxes */}
            <div className="mt-4">
              <h4 className="text-sm font-semibold mb-3 text-gray-700">
                Holidays for {new Date(currentViewYear, currentViewMonth - 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
              </h4>
              <div className="overflow-x-auto scrollbar-thin scrollbar-thumb-green-400 scrollbar-track-gray-100">
                <div className="flex gap-3 pb-2 min-w-max">
                  {publicHolidays
                    .filter(h => {
                      const holidayDate = new Date(formatDateForHolidays(h.date));
                      return holidayDate.getFullYear() === currentViewYear && 
                             holidayDate.getMonth() === currentViewMonth - 1;
                    })
                    .length === 0
                    ? <div className="text-center text-gray-400 py-4 px-6 bg-gray-50 rounded-lg border border-gray-200 min-w-[200px]">
                        No Public Holidays this month
                      </div>
                    : publicHolidays
                        .filter(h => {
                          const holidayDate = new Date(formatDateForHolidays(h.date));
                          return holidayDate.getFullYear() === currentViewYear && 
                                 holidayDate.getMonth() === currentViewMonth - 1;
                        })
                        .map((holiday, idx) => (
                          <div key={idx} className="bg-gradient-to-br from-green-100 to-green-200 border-2 border-green-600 text-green-800 p-4 rounded-xl shadow-md flex-shrink-0 min-w-[180px] max-w-[220px] hover:shadow-lg transition-all duration-200">
                            <div className="flex flex-col">
                              <p className="font-bold text-sm leading-tight mb-1">{holiday.name}</p>
                              <p className="text-xs font-medium text-green-700 bg-green-50 px-2 py-1 rounded-full text-center">
                                {formatDate(holiday.date)}
                              </p>
                            </div>
                          </div>
                        ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* History */}
      <div className="max-w-7xl mx-auto px-4 py-6">
        <Card>
          <CardHeader>
            <CardTitle>All Leave History</CardTitle>
            {/* Debug info */}
            <div className="text-sm text-gray-500">
              Total Records: {history.length}
              {history.length > 0 && (
                <span className="ml-4">
                  Approved: {history.filter(h => h.status?.toLowerCase() === 'approved').length} | 
                  Pending: {history.filter(h => !h.status || h.status?.toLowerCase() === 'pending').length} | 
                  Rejected: {history.filter(h => h.status?.toLowerCase() === 'rejected').length}
                </span>
              )}
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <div className="relative">
              <div className="overflow-auto max-h-[350px]">
                <table className="min-w-full table-auto text-sm text-left">
                  <thead className="sticky top-0 z-10 bg-slate-100 text-gray-700">
                    <tr>
                      <th className="p-3">Type</th>
                      <th className="p-3">Start Date</th>
                      <th className="p-3">End Date</th>
                      <th className="p-3">Reason</th>
                      <th className="p-3">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {balanceLoading
                      ? Array(7).fill(0).map((_, idx) => (
                          <tr key={idx} className="border-b animate-pulse">
                            <td className="p-3"><div className="h-4 w-20 bg-gray-200 rounded" /></td>
                            <td className="p-3"><div className="h-4 w-24 bg-gray-200 rounded" /></td>
                            <td className="p-3"><div className="h-4 w-24 bg-gray-200 rounded" /></td>
                            <td className="p-3"><div className="h-4 w-32 bg-gray-200 rounded" /></td>
                            <td className="p-3"><div className="h-4 w-16 bg-gray-200 rounded" /></td>
                          </tr>
                        ))
                      : history.length > 0
                        ? [...history].reverse().map((leave, index) => {
                            // Debug: log each leave entry to see what data we have
                            console.log('Leave entry:', leave);
                            const status = leave.status || 'Pending';
                            console.log('Status for leave:', status);
                            
                            return (
                              <tr key={index} className="border-b">
                                <td className="p-3 capitalize">{leave.leavetype || leave.leaveType}</td>
                                <td className="p-3">{formatDate(leave.fromdate || leave.fromDate)}</td>
                                <td className="p-3">{formatDate(leave.todate || leave.toDate)}</td>
                                <td className="p-3">{leave.reason}</td>
                                <td className="p-3">
                                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                    (status?.toLowerCase() === 'approved') ? 'bg-green-100 text-green-700' :
                                    (status?.toLowerCase() === 'rejected') ? 'bg-red-100 text-red-600' :
                                    'bg-yellow-100 text-yellow-800'
                                  }`}>
                                    {status}
                                  </span>
                                </td>
                              </tr>
                            );
                          })
                        : (
                            <tr><td colSpan={5} className="p-4 text-center text-gray-400">No leave history found.</td></tr>
                          )}
                  </tbody>
                </table>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default LeaveManagement;
