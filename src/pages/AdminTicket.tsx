
function jsonpRequest(url: string) {
  console.log("📡 JSONP Request started:", url);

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


import React, { useEffect, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { Bell, Home, User, UserCircle, Loader2 } from 'lucide-react';
import AdminTimesheet from './AdminTimesheet';
import RequireLogin from '@/components/ui/RequireLogin';
import NotAuthorized from './NotAuthorized';


type TicketType = {
  ID: string;
  Title: string;
  Priority: string;
  Reason: string;
  Status: 'Pending' | 'In Progress' | 'Rejected' | 'Completed';
  Timestamp: string;
  AssignedTo?: string;
  Comments?: string;
  EmployeeID?: string;
  Name?: string;
};

const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwMMLr-ZLLoZ_LtpXAa7mCBCuX1HMuAZHCrhN8JXwWf1ARn-zNwbb_5VCEZv89lzIrURw/exec';

const TicketManagement = () => {
  const userEmail = localStorage.getItem('userEmail');
  const Rol = localStorage.getItem('userRole');
  if (!userEmail) {
    return <RequireLogin />;
  }
  if (Rol === 'EMPLOYEE') {
    return <NotAuthorized />;
  }
  const navigate = useNavigate();
  const [sheetId, setSheetId] = useState<string | null>(null);
  const [tickets, setTickets] = useState<TicketType[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshingSection, setRefreshingSection] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<'employee' | 'admin'>('employee');
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const profileRef = React.useRef<HTMLDivElement>(null);

  const toggleProfileDropdown = () => {
    setShowProfileDropdown((prev) => !prev);
  };
  const SCRIPT_URLS = "https://script.google.com/macros/s/AKfycbzzd0abBMmyVwpLugvUutca2rNia6BBdPMWPaDFfZcXrJkwWpAxBCosqQb1JMmfQvl7/exec";
  const Notify="https://script.google.com/macros/s/AKfycby8nB0QqveTNZu7yXxjfxISe8HbdspNXAQVdSvNoqXUTwR1aM9su7GB3DO6qzV9riOm/exec";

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
    const data = await jsonpRequest(notifUrl);

    console.log("📢 Notification triggered:", data);
  } catch (err) {
    console.error("Failed to trigger notification:", err);
  }
};


  useEffect(() => {
    const role = localStorage.getItem('userRole') as 'employee' | 'admin' || 'employee';
    setUserRole(role);

    const storedId = localStorage.getItem('spreadsheetId');
    if (!storedId) {
      console.warn('Missing spreadsheetId in localStorage — using mock data.');
      setSheetId(null);
    } else {
      setSheetId(storedId);
    }
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setShowProfileDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    fetchTickets();
  }, [sheetId]);

  const fetchTickets = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${SCRIPT_URL}?action=getPending`);
      if (!res.ok) throw new Error('Network response was not ok');
      
      const rawData = await res.json();

      if (!Array.isArray(rawData)) {
        console.error('Invalid ticket data format');
        setTickets([]);
        return;
      }

      const allTickets: TicketType[] = rawData.map((ticket: any) => {
        const rawStatus = (ticket.status || 'Pending').toLowerCase();
        let status: TicketType['Status'] = 'Pending';

        switch (rawStatus) {
          case 'in progress':
            status = 'In Progress';
            break;
          case 'rejected':
            status = 'Rejected';
            break;
          case 'completed':
            status = 'Completed';
            break;
          default:
            status = 'Pending';
        }

        return {
          ID: String(ticket.id ?? ''),
          Title: String(ticket.title ?? ''),
          Priority: String(ticket.priority ?? 'Low'),
          Reason: String(ticket.reason ?? ''),
          Timestamp: String(ticket.timestamp ?? ''),
          Status: status,
          EmployeeID: String(ticket.employeeId ?? ''),
          Name: String(ticket.name ?? ''),
        };
      });

      const sortedTickets = allTickets.sort(
        (a, b) => new Date(b.Timestamp).getTime() - new Date(a.Timestamp).getTime()
      );

      setTickets(sortedTickets);
    } catch (err) {
      console.error('Fetch error:', err);
      setTickets([]);
    } finally {
      setLoading(false);
    }
  };


  const handleStatusUpdate = async (
  ticketId: string,
  newStatus: TicketType["Status"],
  employeeId?: string
) => {
  if (!ticketId) return;

  setRefreshingSection(newStatus === "Completed" ? "In Progress" : "Pending");

  try {
    const params = new URLSearchParams({ ticketId });
    let action = "";

    if (newStatus === "In Progress" || newStatus === "Rejected") {
      if (!employeeId) return;
      params.append("employeeId", employeeId);
      action = newStatus === "In Progress" ? "in_progress" : "reject";
    } else if (newStatus === "Completed") {
      action = "complete";
    } else {
      return;
    }

    // 1️⃣ Update ticket status
    const res = await fetch(`${SCRIPT_URL}?action=${action}&${params.toString()}`);
    if (!res.ok) throw new Error(`HTTP error! Status: ${res.status}`);
    const text = await res.text();
    if (text === "Missing parameters") throw new Error("Missing required parameters");

    console.log(`✅ Ticket ${ticketId} marked as ${newStatus}`);
    if (employeeId) {
      console.log(employeeId);
      triggerNotification({
        role: "admin",
        requestType: `Ticket ${newStatus}`,
        empId: employeeId,
      });
      
    }
    // await fetchTickets(); 
  } catch (err) {
    alert("some error");
  }
  finally {
    // 4️⃣ Stop loading animation
    setRefreshingSection(null);
  }
};



  const Header = () => (
    <header className="w-full bg-white shadow-sm border-b border-gray-200 px-6 py-4 flex justify-between items-center">
      <div className="flex items-center gap-3">
        <img src="/logos.png" alt="Logo" className="h-10 w-auto object-contain" />
        <div>
          <p className="text-lg font-bold text-green-700 leading-none">EPICAL LAYOUTS PVT LTD</p>
          <p className="text-base font-semibold text-gray-600">
            {userRole === 'admin' ? 'Admin Ticket Dashboard' : 'Employee Ticket System'}
          </p>
        </div>
      </div>

      <div className="flex items-center space-x-6">
        <span className="text-lg font-bold text-green-700">EMPWR</span>

        <button
                    onClick={() => navigate('/admin/notifications')}
                    className="relative text-primary hover:text-primary/80"
                  >
                    <Bell className="h-5 w-5" />
                  </button>

        <div className="relative" ref={profileRef}>
          <button 
            onClick={toggleProfileDropdown}
            className="w-10 h-10 flex items-center justify-center hover:bg-green-100 rounded-full"
          >
            <User className="w-5 h-5 text-green-700" />
          </button>
          
          {showProfileDropdown && (
            <div className="absolute right-0 mt-2 w-44 bg-white shadow-lg rounded-lg z-50 border border-gray-200">
              <button
                onClick={() => {
                  navigate('/admin/profile');
                  setShowProfileDropdown(false);
                }}
                className="w-full px-4 py-2 text-left text-gray-800 hover:bg-green-50 flex items-center gap-2 text-sm"
              >
                <UserCircle className="w-4 h-4 text-green-600" />
                View Profile
              </button>
              <div className="border-t border-gray-200"></div>
            </div>
          )}
        </div>

        <button
          onClick={() => navigate('/admin')}
          className="text-green-700 hover:bg-green-100 p-2 rounded-full transition"
        >
          <Home className="h-5 w-5" />
        </button>
      </div>
    </header>
  );

  function formatDate(dateString: string): string {
    if (!dateString) return 'N/A';
    try {
      const raw = dateString.trim().replace(/"/g, '');
      const date = new Date(raw);
      if (isNaN(date.getTime())) return raw;
      const day = date.getDate().toString().padStart(2, '0');
      const month = (date.getMonth() + 1).toString().padStart(2, '0');
      const year = date.getFullYear();
      return `${day}/${month}/${year}`;
    } catch (err) {
      return 'N/A';
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col">
        <Header />
        <div className="flex-1 flex flex-col items-center justify-center">
          <Loader2 className="h-12 w-12 text-green-600 animate-spin mb-4" />
          <span className="text-green-700 font-semibold text-lg">Loading tickets...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Header />
      <div className="flex-1 p-6 flex flex-col items-center">
        <div className="w-full max-w-6xl grid gap-10">
          {/* Pending Tickets */}
          <h3 className="text-lg font-bold text-gray-700 mt-10">Pending Tickets</h3>
          <div className="bg-white rounded-xl shadow overflow-x-auto relative">
            {refreshingSection === 'Pending' && (
              <div className="absolute inset-0 bg-white bg-opacity-70 z-10 flex items-center justify-center">
                <Loader2 className="h-8 w-8 text-green-600 animate-spin" />
              </div>
            )}
            <table className="min-w-full text-sm text-gray-700">
              <thead className="bg-blue-100 text-gray-800 font-semibold">
                <tr>
                  <th className="p-4 text-left">Employee Name</th>
                  <th className="p-4 text-left">ID</th>
                  <th className="p-4 text-left">Title</th>
                  <th className="p-4 text-left">Priority</th>
                  <th className="p-4 text-left">Timestamp</th>
                  <th className="p-4 text-left">Actions</th>
                </tr>
              </thead>
              <tbody>
                {tickets.filter(t => t.Status === 'Pending').map((ticket, i) => (
                  <tr key={i} className="border-t hover:bg-gray-50">
                    <td className="p-4">{ticket.Name}</td>
                    <td className="p-4 font-semibold">{ticket.ID}</td>
                    <td className="p-4">{ticket.Title}</td>
                    <td className="p-4">{ticket.Priority}</td>
                    <td className="p-4">{formatDate(ticket.Timestamp)}</td>
                    <td className="p-4 flex gap-2">
                      <Button
                        onClick={() => handleStatusUpdate(ticket.ID, 'In Progress', ticket.EmployeeID)}
                        className="bg-blue-600 text-white text-xs px-3 py-1 flex items-center gap-2"
                        disabled={refreshingSection === 'Pending'}
                      >
                        {refreshingSection === 'Pending' ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                        In Progress
                      </Button>
                      <Button
                        onClick={() => handleStatusUpdate(ticket.ID, 'Rejected', ticket.EmployeeID)}
                        className="bg-red-600 text-white text-xs px-3 py-1 flex items-center gap-2"
                        disabled={refreshingSection === 'Pending'}
                      >
                        {refreshingSection === 'Pending' ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                        Reject
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* In Progress Tickets */}
          <h3 className="text-lg font-bold text-gray-700 mt-10">In Progress Tickets</h3>
          <div className="bg-white rounded-xl shadow overflow-x-auto relative">
            {refreshingSection === 'In Progress' && (
              <div className="absolute inset-0 bg-white bg-opacity-70 z-10 flex items-center justify-center">
                <Loader2 className="h-8 w-8 text-green-600 animate-spin" />
              </div>
            )}
            <table className="min-w-full text-sm text-gray-700">
              <thead className="bg-green-100 text-gray-800 font-semibold">
                <tr>
                  <th className="p-4 text-left">Employee Name</th>
                  <th className="p-4 text-left">ID</th>
                  <th className="p-4 text-left">Title</th>
                  <th className="p-4 text-left">Priority</th>
                  <th className="p-4 text-left">Timestamp</th>
                  <th className="p-4 text-left">Status</th>
                  <th className="p-4 text-left">Action</th>
                </tr>
              </thead>
              <tbody>
                {tickets.filter(t => t.Status === 'In Progress').map((ticket, i) => (
                  <tr key={i} className="border-t hover:bg-gray-50">
                    <td className="p-4">{ticket.Name}</td>
                    <td className="p-4 font-semibold">{ticket.ID}</td>
                    <td className="p-4">{ticket.Title}</td>
                    <td className="p-4">{ticket.Priority}</td>
                    <td className="p-4">{formatDate(ticket.Timestamp)}</td>
                    <td className="p-4">
                      <span className="px-2 py-1 text-xs rounded-full bg-blue-100 text-blue-800">In Progress</span>
                    </td>
                    <td className="p-4">
                      <Button
                        onClick={() => handleStatusUpdate(ticket.ID, 'Completed',ticket.EmployeeID)}
                        className="bg-green-600 text-white text-xs px-3 py-1 flex items-center gap-2"
                        disabled={refreshingSection === 'In Progress'}
                      >
                        {refreshingSection === 'In Progress' ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                        Mark as Completed
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Completed Tickets */}
          <h3 className="text-lg font-bold text-gray-700 mt-10">Completed Tickets</h3>
          <div className="bg-white rounded-xl shadow overflow-x-auto">
            <table className="min-w-full text-sm text-gray-700">
              <thead className="bg-gray-200 text-gray-800 font-semibold">
                <tr>
                  <th className="p-4 text-left">Employee Name</th>
                  <th className="p-4 text-left">ID</th>
                  <th className="p-4 text-left">Title</th>
                  <th className="p-4 text-left">Priority</th>
                  <th className="p-4 text-left">Timestamp</th>
                  <th className="p-4 text-left">Status</th>
                </tr>
              </thead>
              <tbody>
                {tickets.filter(t => t.Status === 'Completed').map((ticket, i) => (
                  <tr key={i} className="border-t hover:bg-gray-50">
                    <td className="p-4">{ticket.Name}</td>
                    <td className="p-4 font-semibold">{ticket.ID}</td>
                    <td className="p-4">{ticket.Title}</td>
                    <td className="p-4">{ticket.Priority}</td>
                    <td className="p-4">{formatDate(ticket.Timestamp)}</td>
                    <td className="p-4">
                      <span className="px-2 py-1 text-xs rounded-full bg-green-100 text-green-800">Completed</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TicketManagement;