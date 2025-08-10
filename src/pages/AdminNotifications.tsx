/* eslint-disable react-hooks/rules-of-hooks */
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
    script.onerror = reject;
    document.body.appendChild(script);
  });
}


import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, User, Home, UserCircle, X } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import clsx from 'clsx';
import NotAuthorized from './NotAuthorized';
import RequireLogin from '@/components/ui/RequireLogin';
import { Loader2 } from 'lucide-react';

const tabs = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'read', label: 'Read' },
];

interface Notification {
  REQUEST_ID: string;
  REQUEST_TYPE: string;
  EMP_ID: string;
  EMP_NAME: string;
  DATE: string;
  ACTION: string; // 'seen' or 'unseen'
}

const isAuthenticated = () => !!localStorage.getItem('userEmail');

const AdminNotifications = () => {
  const userEmail = localStorage.getItem('userEmail');
  const userRole = localStorage.getItem('userRole');
  if (!userEmail) {
    return <RequireLogin />;
  }
  if (userRole === 'employee') {
    return <NotAuthorized />;
  }

  const navigate = useNavigate();
  const [tab, setTab] = useState('all');
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [selectedMessage, setSelectedMessage] = useState<Notification | null>(null);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const profileRef = useRef(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
  const fetchNotifications = async () => {
    try {
      const data: any = await jsonpRequest(
        "https://script.google.com/macros/s/AKfycby8nB0QqveTNZu7yXxjfxISe8HbdspNXAQVdSvNoqXUTwR1aM9su7GB3DO6qzV9riOm/exec?actionType=fetch&role=admin"
      );
      const allNotifs: Notification[] = [...data.seen, ...data.unseen];
      setNotifications(allNotifs);
      setLoading(false);
    } catch (err) {
      console.error("Failed to fetch notifications:", err);
    }
    
  };

  fetchNotifications();
}, []);


  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (profileRef.current && !(profileRef.current as any).contains(event.target)) {
        setIsProfileOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleOpenMessage = async (msg: Notification) => {
    console.log(msg.REQUEST_ID);
    if (msg.ACTION !== "seen") {
      // Correct URL format for Google Apps Script: use query params
      await jsonpRequest(
        `https://script.google.com/macros/s/AKfycby8nB0QqveTNZu7yXxjfxISe8HbdspNXAQVdSvNoqXUTwR1aM9su7GB3DO6qzV9riOm/exec?actionType=markSeen&requestId=${encodeURIComponent(msg.REQUEST_ID)}&role=admin`
      );

      setNotifications((prev) =>
        prev.map((n) =>
          n.REQUEST_ID === msg.REQUEST_ID ? { ...n, ACTION: "seen" } : n
        )
      );
    }


    setSelectedMessage(msg);
  };

  const filteredNotifications = notifications.filter((n) => {
    if (tab === 'all') return true;
    if (tab === 'read') return n.ACTION === 'seen';
    return n.ACTION !== 'seen';
  });

  return (
    <div className="min-h-screen bg-gray-50 relative">
      {/* Header */}
      <header className="bg-white shadow-sm border-b px-6 py-4 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <img src="/logos.png" alt="Logo" className="h-10 w-auto" />
          <div>
            <p className="text-lg font-bold text-green-700">EPICAL LAYOUTS PVT LTD</p>
            <p className="text-sm text-gray-600">Admin Notifications</p>
          </div>
        </div>
        <div className="flex items-center gap-5">
          <span className="text-lg font-bold text-green-700">EMPWR</span>
          <div className="relative" ref={profileRef}>
            <button onClick={() => setIsProfileOpen((prev) => !prev)} className="rounded-full p-2 hover:bg-green-100">
              <User className="w-5 h-5 text-green-700" />
            </button>
            {isProfileOpen && (
              <div className="absolute right-0 mt-2 w-44 bg-white rounded shadow z-50">
                <button
                  onClick={() => {
                    navigate('/admin/profile');
                    setIsProfileOpen(false);
                  }}
                  className="w-full px-4 py-2 flex items-center gap-2 hover:bg-green-50"
                >
                  <UserCircle className="w-4 h-4 text-green-600" /> View Profile
                </button>
              </div>
            )}
          </div>
          <button onClick={() => navigate('/admin')} className="p-2 hover:bg-green-100 rounded-full">
            <Home className="w-5 h-5 text-green-700" />
          </button>
        </div>
      </header>
      

      {/* Main Content */}
      <main className="max-w-4xl mx-auto py-8 px-4">
        {loading ? (
            <div className="flex min-h-screen items-center justify-center">
              <div className="flex flex-col items-center">
                <Loader2 className="h-12 w-12 text-green-600 animate-spin mb-4" />
                <span className="text-green-700 font-semibold text-lg">
                  Loading notifications...
                </span>
              </div>
            </div>
          ) : (
            <>
        {/* Tabs */}
        <div className="flex space-x-4 border-b border-gray-200 mb-6 pb-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => {
                setTab(t.id);
                setSelectedMessage(null);
              }}
              className={clsx(
                'pb-2 font-medium text-sm',
                tab === t.id ? 'text-green-600 border-b-2 border-green-600' : 'text-gray-600 hover:text-green-600'
              )}
            >
              {t.label} Messages
            </button>
          ))}
        </div>

        {/* Message List or Detail View */}
        {selectedMessage ? (
          <Card className="shadow-md bg-white p-6 relative">
            <button
              onClick={() => setSelectedMessage(null)}
              className="absolute top-4 right-4 p-1 text-gray-500 hover:text-red-500"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-4 mb-4">
              <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center">
                <Mail className="text-blue-600 w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">{selectedMessage.REQUEST_TYPE}</h3>
                <p className="text-sm text-gray-500">
                  {new Date(selectedMessage.DATE).toLocaleString()}
                </p>
              </div>
            </div>
            <p className="text-gray-800 leading-relaxed">
              {selectedMessage.EMP_NAME} asked for {selectedMessage.REQUEST_TYPE}
            </p>
          </Card>
        ) : (
          <div className="space-y-4">
            {filteredNotifications.map((n) => (
              <Card
                key={n.REQUEST_ID}
                onClick={() => handleOpenMessage(n)}
                className={clsx(
                  'cursor-pointer transition-shadow shadow-sm hover:shadow-md',
                  n.ACTION === 'seen' ? 'bg-white' : 'bg-green-50'
                )}
              >
                <CardContent className="flex gap-4 p-5">
                  <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
                    <Mail className="text-blue-600 w-5 h-5" />
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-gray-800">{n.REQUEST_TYPE}</p>
                    <p className="text-sm text-gray-700 mt-1 truncate">
                      {n.EMP_NAME} asked for {n.REQUEST_TYPE}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      {new Date(n.DATE).toLocaleString()}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))}
            {filteredNotifications.length === 0 && (
              <p className="text-gray-500 text-center py-10">No {tab} messages available.</p>
            )}
          </div>
        )}
        </>
  )}
      </main>
      
        
    </div>
    
  );
};

export default AdminNotifications;
