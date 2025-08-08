// Timesheet.tsx
import React, { useEffect, useState, useCallback,useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { v4 as uuidv4 } from 'uuid';
import { ArrowLeft, Plus, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import {
  Select, SelectTrigger, SelectValue, SelectContent, SelectItem,
} from '@/components/ui/select';
import styles from './Timesheet.module.css';
import {  Bell, Home, User, UserCircle } from 'lucide-react';
import RequireLogin from '@/components/ui/RequireLogin';
import NotAuthorized from './NotAuthorized';


const COLORS = [
  '#FF69B4', '#FFA500', '#00CED1', '#4CAF50', '#8E44AD',
  '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FECA57',
  '#FF9FF3', '#54A0FF', '#5F27CD', '#00D2D3', '#FF9F43',
  '#3742FA', '#2F3542', '#FF3838', '#FF6348', '#70A1FF',
  '#A4B0BE', '#57606F', '#2ED573', '#FFA502', '#FF6B81'
];
// Main timesheet actions URL (keep original)
const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzzTJhqk26mjgon8mGTuJmNC-yylkjOz5mNItVe9gD8PNL_5IH4Y_vTPFkP-JqFpvAkfQ/exec";
// AdminProject URL for fetching active projects only
const PROJECTS_URL = "https://script.google.com/macros/s/AKfycbwWy9JiCu0WPRQjDyEe5tG6LrdQSxIYkLPJS94bsOJsQwRovMz24oADW9SaY3EddjwT/exec";

// Function to get consistent color for a project using string hash
const getProjectColor = (projectName: string) => {
  if (!projectName) return COLORS[0];
  
  // Simple hash function to convert project name to a consistent index
  let hash = 0;
  for (let i = 0; i < projectName.length; i++) {
    const char = projectName.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  
  // Get absolute value and mod by colors length for consistent color assignment
  const colorIndex = Math.abs(hash) % COLORS.length;
  return COLORS[colorIndex];
};

interface TimesheetEntry {
  project: string;
  task: string;
  start: string;
  end: string | null;
}

interface DailyLogs {
  [date: string]: TimesheetEntry[];
}

const formatTime = (s: number) => {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
};

// Calculate elapsed time from server start time
const calculateServerElapsed = (serverStartTime: string): number => {
  if (!serverStartTime) return 0;
  
  const now = new Date();
  const startTime = new Date();
  const [hours, minutes, seconds] = serverStartTime.split(':').map(Number);
  startTime.setHours(hours, minutes, seconds, 0);
  
  // If start time is in the future (next day scenario), subtract a day
  if (startTime > now) {
    startTime.setDate(startTime.getDate() - 1);
  }
  
  return Math.floor((now.getTime() - startTime.getTime()) / 1000);
};

// Generate last 7 days dynamically
const timeSlots = ['09:00','10:00','11:00','12:00','13:00','14:00','15:00','16:00','17:00','18:00'];

const getTopOffset = (start: string) => {
  const [h, m] = start.split(':').map(Number);
  
  // Grid structure:
  // Row 0: Header (80px height)
  // Row 1: 09:00 slot (60px height) 
  // Row 2: 10:00 slot (60px height)
  // Row 3: 11:00 slot (60px height)
  // Row 4: 12:00 slot (60px height)
  // etc.
  
  const headerHeight = 80;
  const timeSlotHeight = 60;
  
  // Calculate which time slot row this time falls into
  // 9:00 = row 1, 10:00 = row 2, 12:00 = row 4, etc.
  const timeSlotRow = h - 9 + 1; // +1 because row 0 is header
  
  // Clamp to valid range
  const clampedTimeSlotRow = Math.max(1, Math.min(10, timeSlotRow)); // rows 1-10 for 9:00-18:00
  
  // Calculate base position: start at the beginning of the time slot row
  const rowStartPosition = headerHeight + (clampedTimeSlotRow - 1) * timeSlotHeight;
  
  // Add minute offset within the time slot
  const minuteOffset = (m / 60) * timeSlotHeight;
  
  const result = rowStartPosition + minuteOffset;
  console.log(`getTopOffset for ${start}: hour=${h}, minute=${m}, timeSlotRow=${timeSlotRow}, rowStartPosition=${rowStartPosition}, minuteOffset=${minuteOffset}, result=${result}`);
  
  return result;
};

const getHeight = (start: string, end: string) => {
  const [h1, m1] = start.split(':').map(Number);
  const [h2, m2] = end.split(':').map(Number);
  
  // Calculate duration in minutes
  const durationMinutes = (h2 * 60 + m2) - (h1 * 60 + m1);
  
  // Convert to pixels: 60px per hour = 1px per minute
  const heightPx = (durationMinutes / 60) * 60;
  
  // Minimum height of 30px for visibility
  const result = Math.max(heightPx, 30);
  console.log(`getHeight for ${start}-${end}: duration=${durationMinutes}min, heightPx=${heightPx}, result=${result}`);
  
  return result;
};

const getRunningHeight = (start: string) => {
  const [h1, m1] = start.split(':').map(Number);
  const now = new Date();
  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();
  
  // Calculate duration from start time to current time in minutes
  let durationMinutes = (currentHour * 60 + currentMinute) - (h1 * 60 + m1);
  
  // If duration is negative (task started later in the day), use minimum height
  if (durationMinutes <= 0) {
    return 30; // Minimum height
  }
  
  // If the task has been running for more than a day, cap at reasonable height
  if (durationMinutes > 24 * 60) {
    durationMinutes = 24 * 60; // Cap at 24 hours
  }
  
  // Convert to pixels: 60px per hour = 1px per minute  
  const heightPx = (durationMinutes / 60) * 60;
  
  // Minimum height of 30px for visibility
  return Math.max(heightPx, 30);
};

export default function Timesheet() {
  // State for active projects
  const [activeProjects, setActiveProjects] = useState<string[]>([]);
  const navigate = useNavigate();
  const [project, setProject] = useState('');
  const [task, setTask] = useState('');
  const [breaks, setBreaks] = useState('');
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerPaused, setTimerPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [pausedTime, setPausedTime] = useState(0); // Time spent in pause
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [serverStartTime, setServerStartTime] = useState<string>('');
  const [logs, setLogs] = useState<DailyLogs>({});
  const [showCheckIn, setShowCheckIn] = useState(false);
  const [showAddEntry, setShowAddEntry] = useState(false);
  const [loading, setLoading] = useState(false);
  const [currentTask, setCurrentTask] = useState<TimesheetEntry | null>(null);
  const [days, setDays] = useState<string[]>([]);
  const [availableDates, setAvailableDates] = useState<string[]>([]);
  const [allDates, setAllDates] = useState<string[]>([]); // All dates from backend for filtering
  const [filterStartDate, setFilterStartDate] = useState<string>('');
  const [expandedEntries, setExpandedEntries] = useState<Set<string>>(new Set()); // Track expanded timesheet entries
  const [refreshTrigger, setRefreshTrigger] = useState(0); // Force re-render for running task heights
  const [isCheckingOut, setIsCheckingOut] = useState(false); // Prevent timer restoration after checkout
  const [hasRecentEntry, setHasRecentEntry] = useState(false); // Track recent entries for immediate display
  
  // Checkout popup state
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [checkoutTaskEdit, setCheckoutTaskEdit] = useState('');
  
  // Add Entry form state
  const [addEntryProject, setAddEntryProject] = useState('');
  const [addEntryTask, setAddEntryTask] = useState('');
  const [addEntryStartTime, setAddEntryStartTime] = useState('');
  const [addEntryEndTime, setAddEntryEndTime] = useState('');

  // Profile dropdown state
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  // Track last checked-out task to prevent auto-restoration
  const lastCheckedOutTaskRef = useRef<{ project: string; start: string; timestamp: number } | null>(null);
  const isCheckingOutRef = useRef(false);

  // Debug function to check and set spreadsheetId if needed
  const ensureSpreadsheetId = () => {
    let spreadsheetId = localStorage.getItem('spreadsheetId');
    if (!spreadsheetId) {
      console.warn('No spreadsheetId found in localStorage');
      // Set the default spreadsheet ID from the backend
      const defaultSpreadsheetId = '1WGvnJUF5n1ZoKHk5y8DzztYSuKhuNJBb-mquGwiRZ1w';
      localStorage.setItem('spreadsheetId', defaultSpreadsheetId);
      spreadsheetId = defaultSpreadsheetId;
      console.log('Set default spreadsheetId:', spreadsheetId);
    }
    console.log('Current spreadsheetId:', spreadsheetId);
    return spreadsheetId;
  };

  // Enhanced data fetching with multiple strategies
  const fetchTimesheetData = useCallback(async (userEmail: string, empId: string) => {
    console.log(`Attempting to fetch data for email: ${userEmail}, empId: ${empId}`);
    
    const spreadsheetId = localStorage.getItem('spreadsheetId');
    console.log('SpreadsheetId from localStorage:', spreadsheetId);
    
    const requestData = {
      action: 'getLogs',
      email: userEmail,
      empId: empId,
      spreadsheetId: spreadsheetId || ''
    };
    
    console.log('Request data being sent:', requestData);

    // Strategy 1: Direct POST request
    try {
      console.log('Strategy 1: Direct POST request');
      const response = await fetch(SCRIPT_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams(requestData),
      });

      if (response.ok) {
        const result = await response.json();
        console.log('Strategy 1 success:', result);
        return result;
      } else {
        console.log('Strategy 1 failed with status:', response.status);
        throw new Error(`HTTP ${response.status}`);
      }
    } catch (error) {
      console.log('Strategy 1 error:', error);
    }

    // Strategy 2: GET request
    try {
      console.log('Strategy 2: GET request');
      const params = new URLSearchParams(requestData);
      const getResponse = await fetch(`${SCRIPT_URL}?${params}`, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
        },
      });

      if (getResponse.ok) {
        const result = await getResponse.json();
        console.log('Strategy 2 success:', result);
        return result;
      } else {
        console.log('Strategy 2 failed with status:', getResponse.status);
        throw new Error(`HTTP ${getResponse.status}`);
      }
    } catch (error) {
      console.log('Strategy 2 error:', error);
    }

    // Strategy 3: POST with CORS mode
    try {
      console.log('Strategy 3: POST with CORS mode');
      const corsResponse = await fetch(SCRIPT_URL, {
        method: 'POST',
        mode: 'cors',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Accept': 'application/json',
        },
        body: new URLSearchParams(requestData),
      });

      if (corsResponse.ok) {
        const result = await corsResponse.json();
        console.log('Strategy 3 success:', result);
        return result;
      } else {
        console.log('Strategy 3 failed with status:', corsResponse.status);
        throw new Error(`HTTP ${corsResponse.status}`);
      }
    } catch (error) {
      console.log('Strategy 3 error:', error);
    }

    // If all strategies fail, return null
    console.error('All fetch strategies failed');
    return null;
  }, []);

  // Fetch timesheet data from backend
  const loadTimesheetData = useCallback(async () => {
    try {
      setLoading(true);
      const userEmail = localStorage.getItem('userEmail');
      const empId = localStorage.getItem('userId');
      
      if (!userEmail || !empId) {
        console.log('No user data found');
        return;
      }

      console.log('Fetching timesheet data for:', { userEmail, empId });

      // Use the enhanced fetch function
      const result = await fetchTimesheetData(userEmail, empId);
        
        // Process the result if we got one
        if (result) {
          // Debug logging to see what we actually received
          console.log('Full result object:', result);
          console.log('result.availableDates:', result.availableDates);
          console.log('Type of result.availableDates:', typeof result.availableDates);
          console.log('Is array:', Array.isArray(result.availableDates));
          console.log('Length:', result.availableDates ? result.availableDates.length : 'N/A');
          console.log('result.error:', result.error);
          
          // ALWAYS use available dates from backend if they exist, regardless of logs or errors
          if (result.availableDates && Array.isArray(result.availableDates) && result.availableDates.length > 0) {
            const datesFromBackend = result.availableDates; // These are the last 7 days
            setAvailableDates(datesFromBackend);
            
            // Also store all dates if provided for filtering purposes
            if (result.allDates && Array.isArray(result.allDates)) {
              setAllDates(result.allDates);
              console.log('✅ SUCCESS: Stored all dates for filtering:', result.allDates);
            } else {
              // Fallback: use availableDates as allDates if allDates not provided
              setAllDates(datesFromBackend);
            }
            
            // Convert ISO dates (yyyy-mm-dd) to display format (dd-mm-yyyy)
            const displayDates = datesFromBackend.map(isoDate => {
              if (isoDate.match(/^\d{4}-\d{2}-\d{2}$/)) {
                // Backend date is in YYYY-MM-DD format, convert to DD-MM-YYYY for display
                const [yyyy, mm, dd] = isoDate.split('-');
                return `${dd}-${mm}-${yyyy}`;
              } else {
                // If backend date is already in another format, use as is for now
                return isoDate;
              }
            });
            setDays(displayDates);
            
            console.log('✅ SUCCESS: Using default dates from backend (last 7 days):', datesFromBackend);
            console.log('✅ SUCCESS: Display dates:', displayDates);
            console.log('Correlation check:');
            displayDates.forEach((displayDate, index) => {
              console.log(`  ${datesFromBackend[index]} -> ${displayDate}`);
            });
          } else {
            // No dates from backend - show empty state
            console.log('❌ FAILED: No availableDates from backend - showing empty state');
            console.log('Condition check results:');
            console.log('  result.availableDates exists:', !!result.availableDates);
            console.log('  is array:', Array.isArray(result.availableDates));
            console.log('  length > 0:', result.availableDates ? result.availableDates.length > 0 : false);
            setDays([]);
            setAvailableDates([]);
            setAllDates([]);
          }
          
          // Filter logs to only include available dates (only if we have logs)
          if (result.logs && typeof result.logs === 'object') {
            const filteredLogs: DailyLogs = {};
            // Use the availableDates we just set (which are in YYYY-MM-DD format from backend)
            const targetDates = result.availableDates || [];

            console.log('Target dates for filtering:', targetDates);
            console.log('Available dates in response:', Object.keys(result.logs));
            console.log('Raw logs object from backend:', result.logs);

            Object.entries(result.logs).forEach(([date, entries]) => {
              // The date from logs should match the availableDates from backend
              console.log(`Checking date: ${date} against target dates`, { includes: targetDates.includes(date) });
              console.log(`Entries for ${date}:`, entries);
              
              // Include ALL logs, not just those in targetDates for better filtering support
              if (entries && (Array.isArray(entries) || typeof entries === 'object')) {
                // Ensure entries is an array and contains valid timesheet entries
                const validEntries = Array.isArray(entries) 
                  ? entries.filter(entry => entry && typeof entry === 'object' && entry.start)
                  : [];
                
                filteredLogs[date] = validEntries as TimesheetEntry[];
                console.log(`Added ${validEntries.length} entries for ${date}`);
              } else {
                console.log(`Date ${date} has invalid entries, skipping`);
              }
            });

            setLogs(filteredLogs);
            console.log('Final filtered logs:', filteredLogs);
            
            // Check for running tasks (entries with empty end time) and restore timer state
            // But only if we're not in the middle of a checkout process
            if (!isCheckingOut && !isCheckingOutRef.current) {
              const today = new Date().toISOString().split('T')[0];
              const todayEntries = filteredLogs[today] || [];
              const runningEntry = todayEntries.find(entry => 
                !entry.end || entry.end === '' || entry.end === null
              );
              
              console.log('Timer restoration check:', { 
                isCheckingOut, 
                isCheckingOutRef: isCheckingOutRef.current,
                todayEntries: todayEntries.length, 
                runningEntry,
                currentTimerRunning: timerRunning,
                lastCheckedOutTask: lastCheckedOutTaskRef.current
              });
              
              if (runningEntry) {
                console.log('⚠️ Found running task from backend - checking if it was just checked out');
                console.log('Current states before potential restoration:', {
                  timerRunning,
                  currentTask: currentTask?.project || 'none',
                  isCheckingOut
                });
                
                // Check if this is the same task we just checked out recently (within last 30 seconds)
                const isRecentlyCheckedOut = lastCheckedOutTaskRef.current &&
                  lastCheckedOutTaskRef.current.project === runningEntry.project &&
                  lastCheckedOutTaskRef.current.start === runningEntry.start &&
                  (Date.now() - lastCheckedOutTaskRef.current.timestamp) < 30000; // 30 seconds
                
                if (isRecentlyCheckedOut) {
                  console.log('🛑 BLOCKING: This task was just checked out, preventing restoration:', {
                    checkedOutTask: lastCheckedOutTaskRef.current,
                    runningEntry,
                    timeSinceCheckout: Date.now() - lastCheckedOutTaskRef.current.timestamp
                  });
                  return; // Exit early to prevent restoration
                }
                
                // Only restore if we're not in a checkout state and timer isn't already running
                if (!timerRunning && !currentTask) {
                  console.log('✅ Restoring running task from backend:', runningEntry);
                  
                  // Restore timer state
                  setTimerRunning(true);
                  setTimerPaused(false);
                  setCurrentTask({
                    project: runningEntry.project,
                    task: runningEntry.task,
                    start: runningEntry.start,
                    end: null
                  });
                  setServerStartTime(runningEntry.start);
                  setProject(runningEntry.project);
                  setTask(runningEntry.task);
                  
                  console.log('Restored running task state after refresh');
                } else {
                  console.log('🛑 Skipping timer restoration - already have local state or in checkout');
                }
              } else {
                console.log('No running task found in today\'s entries');
              }
            } else {
              console.log('🛑 Checkout in progress - skipping running task restoration completely');
            }
          } else {
            console.log('No logs in response, setting empty logs');
            setLogs({});
          }
          
          // Log any errors if they exist
          if (result && result.error) {
            console.error('Backend returned error:', result.error);
          }
        } else {
          console.log('No result received from backend');
          setLogs({});
          setDays([]);
          setAvailableDates([]);
          setAllDates([]);
        }
      
      console.log('Timesheet loading completed');
    } catch (error) {
      console.error('Error loading timesheets:', error);
      setLogs({});
      // Show empty state on error instead of generating fallback dates
      console.log('Error occurred - showing empty state');
      setDays([]);
      setAvailableDates([]);
      setAllDates([]);
    } finally {
      setLoading(false);
    }
  }, [fetchTimesheetData, isCheckingOut, timerRunning, currentTask]);

  // Fetch active projects from Apps Script (AdminProject URL)
  useEffect(() => {
    async function fetchActiveProjects() {
      try {
        const url = `${PROJECTS_URL}?action=list`;
        const res = await fetch(url);
        const data = await res.json();
        console.log('FFFFFFFF:', data);
        // Only include projects with status 'Active' and access === 'Public'
        const publicActive = Array.isArray(data)
          ? data.filter((p: { status: string; access: string }) => p.status === 'Active' && p.access === 'Public')
            .map((p: { name: string }) => p.name)
          : [];
        setActiveProjects(publicActive);
      } catch (err) {
        setActiveProjects([]);
      }
    }
    fetchActiveProjects();
  }, []);
  // Load existing timesheets from Google Apps Script
  useEffect(() => {
    const spreadsheetId = ensureSpreadsheetId();
    if (!spreadsheetId) {
      console.warn('No spreadsheetId found in localStorage. Using default or prompting user.');
    }
    loadTimesheetData();
  }, [loadTimesheetData]);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    // Only run timer if we're actually supposed to be running and not in checkout process
    if (timerRunning && !timerPaused && !isCheckingOut) {
      timer = setInterval(() => {
        setElapsed(prev => prev + 1);
        console.log('⏱️ Timer tick - elapsed:', elapsed + 1, 'running:', timerRunning, 'checkout:', isCheckingOut);
      }, 1000);
    } else {
      console.log('⏹️ Timer stopped - running:', timerRunning, 'paused:', timerPaused, 'checkout:', isCheckingOut);
    }
    return () => {
      if (timer) {
        clearInterval(timer);
        console.log('🧹 Timer interval cleared');
      }
    };
  }, [timerRunning, timerPaused, isCheckingOut, elapsed]);

  // Timer to refresh running task heights in real-time
  useEffect(() => {
    let refreshTimer: NodeJS.Timeout;
    // Always refresh every 5 seconds to ensure UI stays in sync
    refreshTimer = setInterval(() => {
      setRefreshTrigger(prev => prev + 1);
      console.log('🔄 5-second refresh triggered, current timer state:', { timerRunning, currentTask: currentTask?.project || 'none' });
    }, 5000); // Update every 5 seconds for immediate UI responsiveness
    return () => clearInterval(refreshTimer);
  }, [logs, timerRunning, currentTask]);

  // Timer to check at 21:00 if user is checked in but not checked out, and send reminder email
  useEffect(() => {
    function checkAndSendReminder() {
      if (timerRunning && currentTask) {
        const now = new Date();
        const hour = now.getHours();
        const minute = now.getMinutes();
        // If time is 21:00 (9 PM) and not checked out
        if (hour === 21 && minute === 0) {
          const userEmail = localStorage.getItem('userEmail');
          if (userEmail) {
            // Call backend to send reminder email
            submitToGoogleScript({
              action: 'sendCheckoutReminder',
              email: userEmail
            });
            console.log('Sent checkout reminder email to', userEmail);
          }
        }
      }
    }
    // Check every minute
    const timer = setInterval(checkAndSendReminder, 60000);
    return () => clearInterval(timer);
  }, [timerRunning, currentTask]);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setIsProfileOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [setIsProfileOpen]);

  // Dynamic grid columns based on available days and filter
  useEffect(() => {
    let currentDays: string[];
    if (filterStartDate && allDates.length > 0) {
      // Show 7 days starting from filterStartDate, using allDates to check availability
      const startDate = new Date(filterStartDate);
      const filteredDates = [];
      const filteredDayLabels = [];
      
      for (let i = 0; i < 7; i++) {
        const currentDate = new Date(startDate);
        currentDate.setDate(startDate.getDate() + i);
        const isoDate = currentDate.toISOString().split('T')[0];
        
        // Check if this date exists in our all available dates
        const dateIndex = allDates.indexOf(isoDate);
        if (dateIndex !== -1) {
          filteredDates.push(isoDate);
          // Convert back to display format
          const [yyyy, mm, dd] = isoDate.split('-');
          filteredDayLabels.push(`${dd}-${mm}-${yyyy}`);
        } else {
          // Include the date even if no data exists
          filteredDates.push(isoDate);
          const formattedDay = currentDate.toLocaleDateString('en-US', { 
            month: 'short', 
            day: 'numeric' 
          });
          filteredDayLabels.push(formattedDay);
        }
      }
      
      currentDays = filteredDayLabels;
    } else {
      // Use default last 7 days
      currentDays = days;
    }
    
    if (currentDays.length > 0) {
      const gridElement = document.querySelector(`.${styles.scheduleGrid}`) as HTMLElement;
      if (gridElement) {
        gridElement.style.gridTemplateColumns = `100px repeat(${currentDays.length}, 1fr)`;
      }
    }
  }, [days, filterStartDate, availableDates, allDates]);

  // Force UI re-render when timer state changes (especially after checkout)
  useEffect(() => {
    console.log('Timer state changed:', { 
      timerRunning, 
      currentTask: currentTask?.project || 'none',
      showCheckoutModal 
    });
  }, [timerRunning, currentTask, showCheckoutModal]);

  if (!localStorage.getItem('userEmail')) {
    return <RequireLogin />;
  }
  const userRole = localStorage.getItem('userRole');
  if (userRole !== 'employee') {
    return <NotAuthorized />;
  }

  const submitToGoogleScript = async (data: Record<string, string>) => {
    console.log('Submitting to Google Apps Script:', data);
    
    // Add spreadsheetId to all requests
    const spreadsheetId = localStorage.getItem('spreadsheetId');
    console.log('SpreadsheetId being added to request:', spreadsheetId);
    
    const requestData = {
      ...data,
      spreadsheetId: spreadsheetId || ''
    };
    
    console.log('Complete request data with spreadsheetId:', requestData);
    
    try {
      // First try direct fetch
      const response = await fetch(SCRIPT_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams(requestData),
        mode: 'no-cors' // This prevents CORS errors but we won't get response data
      });
      
      console.log('Data submitted via fetch');
      return;
    } catch (error) {
      console.log('Fetch failed, using iframe fallback:', error);
    }
    
    // Fallback: Use iframe method but ensure it's properly contained
    try {
      // Create a completely hidden iframe
      const iframe = document.createElement('iframe');
      iframe.style.display = 'none';
      iframe.style.visibility = 'hidden';
      iframe.style.position = 'absolute';
      iframe.style.left = '-9999px';
      iframe.style.top = '-9999px';
      iframe.style.width = '1px';
      iframe.style.height = '1px';
      iframe.name = `hidden-form-target-${Date.now()}`;
      iframe.src = 'about:blank';
      
      // Add iframe to body
      document.body.appendChild(iframe);
      
      // Wait for iframe to be ready
      iframe.onload = () => {
        const form = document.createElement('form');
        form.action = SCRIPT_URL;
        form.method = 'POST';
        form.target = iframe.name;
        form.style.display = 'none';

        Object.entries(requestData).forEach(([key, value]) => {
          const input = document.createElement('input');
          input.type = 'hidden';
          input.name = key;
          input.value = value;
          form.appendChild(input);
        });

        document.body.appendChild(form);
        form.submit();
        console.log('Form submitted to Google Apps Script via iframe');
        
        // Clean up after submission
        setTimeout(() => {
          if (document.body.contains(form)) {
            document.body.removeChild(form);
          }
          if (document.body.contains(iframe)) {
            document.body.removeChild(iframe);
          }
        }, 2000);
      };
    } catch (error) {
      console.error('Error in submitToGoogleScript fallback:', error);
    }
  };

  const handleCheckIn = async () => {
    if (!project || !task) return alert('Fill all fields');
    
    try {
      setLoading(true);
      const userEmail = localStorage.getItem('userEmail');
      const empId = localStorage.getItem('userId');
      const startTimeStr = new Date().toTimeString().slice(0, 8);
      
      // Validate we have required data
      if (!userEmail || !empId) {
        console.error('Missing user data:', { userEmail, empId });
        console.log('All localStorage data:', {
          userEmail: localStorage.getItem('userEmail'),
          userId: localStorage.getItem('userId'),
          userName: localStorage.getItem('userName'),
          userRole: localStorage.getItem('userRole')
        });
        alert('User session expired. Please log in again.');
        navigate('/');
        return;
      }
      
      console.log('Check-in data:', { userEmail, empId, project, task, startTimeStr });
      
      // Submit to Google Apps Script using form submission
      submitToGoogleScript({
        action: 'checkin',
        email: userEmail,
        empId: empId,
        project,
        task,
        start: startTimeStr
      });

      // Update local state optimistically
      setStartTime(new Date());
      setServerStartTime(startTimeStr);
      setTimerRunning(true);
      setTimerPaused(false);
      setElapsed(0);
      setPausedTime(0);
      setCurrentTask({ project, task, start: startTimeStr, end: null });
      setShowCheckIn(false);
      
      // Update local logs
      const today = new Date().toISOString().split('T')[0];
      const newEntry = { project, task, start: startTimeStr, end: null };
      setLogs(prev => ({
        ...prev,
        [today]: [...(prev[today] || []), newEntry]
      }));
      
      console.log('Check-in submitted to Google Script');
      
      // Reload timesheet data immediately to show the new entry
      setTimeout(() => {
        loadTimesheetData();
      }, 500); // Reduced delay for faster updates
    } catch (error) {
      console.error('Error checking in:', error);
      alert('Error checking in');
    } finally {
      setLoading(false);
    }
  };

  const handleAddEntry = async () => {
    if (!addEntryProject || !addEntryTask || !addEntryStartTime || !addEntryEndTime) {
      alert('Please fill all fields');
      return;
    }
    
    // Convert HH:MM to HH:MM:SS format for backend compatibility
    const startTimeFormatted = addEntryStartTime.includes(':') && addEntryStartTime.length === 5 
      ? addEntryStartTime + ':00' 
      : addEntryStartTime;
    const endTimeFormatted = addEntryEndTime.includes(':') && addEntryEndTime.length === 5 
      ? addEntryEndTime + ':00' 
      : addEntryEndTime;
    
    try {
      setLoading(true);
      const userEmail = localStorage.getItem('userEmail');
      const empId = localStorage.getItem('userId');
      
      if (!userEmail || !empId) {
        console.error('Missing user data:', { userEmail, empId });
        alert('User session expired. Please log in again.');
        navigate('/');
        return;
      }
      
      console.log('Adding completed entry:', { 
        userEmail, 
        empId, 
        project: addEntryProject, 
        task: addEntryTask, 
        start: startTimeFormatted, 
        end: endTimeFormatted 
      });
      
      // Submit completed entry to Google Apps Script
      submitToGoogleScript({
        action: 'addEntry',
        email: userEmail,
        empId: empId,
        project: addEntryProject,
        task: addEntryTask,
        start: startTimeFormatted,
        end: endTimeFormatted
      });

      // Update local logs optimistically and force visual refresh
      const today = new Date().toISOString().split('T')[0];
      const newEntry = { 
        project: addEntryProject, 
        task: addEntryTask, 
        start: startTimeFormatted, 
        end: endTimeFormatted 
      };
      
      // Update logs immediately
      setLogs(prev => {
        const updatedLogs = {
          ...prev,
          [today]: [...(prev[today] || []), newEntry]
        };
        console.log('Optimistically updated logs:', updatedLogs);
        return updatedLogs;
      });
      
      // Force a visual refresh for running task heights
      setRefreshTrigger(prev => prev + 1);
      setHasRecentEntry(true);
      
      // Reset form and close modal
      setAddEntryProject('');
      setAddEntryTask('');
      setAddEntryStartTime('');
      setAddEntryEndTime('');
      setShowAddEntry(false);
      
      console.log('Completed entry added to Google Script');
      
      // Reload timesheet data immediately to show the new entry
      setTimeout(() => {
        loadTimesheetData();
        // Reset recent entry flag after data loads
        setTimeout(() => {
          setHasRecentEntry(false);
        }, 1000);
      }, 500); // Reduced delay to make it appear faster
    } catch (error) {
      console.error('Error adding entry:', error);
      alert('Error adding entry');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!startTime || !currentTask || !timerRunning) {
      console.log('handleSubmit: No active task to submit');
      return;
    }
    
    try {
      setLoading(true);
      const userEmail = localStorage.getItem('userEmail');
      const empId = localStorage.getItem('userId');
      const endTimeStr = new Date().toTimeString().slice(0, 8);
      
      // Validate we have required data
      if (!userEmail || !empId) {
        console.error('Missing user data for checkout:', { userEmail, empId });
        console.log('All localStorage data:', {
          userEmail: localStorage.getItem('userEmail'),
          userId: localStorage.getItem('userId'),
          userName: localStorage.getItem('userName'),
          userRole: localStorage.getItem('userRole')
        });
        alert('User session expired. Please log in again.');
        navigate('/');
        return;
      }
      
      console.log('Check-out data:', { userEmail, empId, endTimeStr });
      
      // Submit to Google Apps Script using form submission
      submitToGoogleScript({
        action: 'checkout',
        email: userEmail,
        empId: empId,
        end: endTimeStr
      });

      // Update local state optimistically
      setTimerRunning(false);
      setTimerPaused(false);
      setElapsed(0);
      setPausedTime(0);
      setProject('');
      setTask('');
      setBreaks('');
      setServerStartTime('');
      
      // Update local logs
      const today = new Date().toISOString().split('T')[0];
      setLogs(prev => ({
        ...prev,
        [today]: (prev[today] || []).map(entry => 
          entry.start === currentTask.start && !entry.end 
            ? { ...entry, end: endTimeStr }
            : entry
        )
      }));
      
      setCurrentTask(null);
      console.log('Check-out submitted to Google Script');
      
      // Reload timesheet data after a short delay to ensure backend is updated
      setTimeout(() => {
        loadTimesheetData();
      }, 1000);
    } catch (error) {
      console.error('Error checking out:', error);
      alert('Error checking out');
    } finally {
      setLoading(false);
    }
  };

  const handlePause = () => {
    if (timerRunning && !timerPaused) {
      setTimerPaused(true);
      setPausedTime(prev => prev + elapsed);
      console.log('Timer paused');
    } else if (timerPaused) {
      setTimerPaused(false);
      console.log('Timer resumed');
    }
  };

  const handleStop = async () => {
    // Additional safeguards to prevent checkout modal from showing when no task is running
    if (!currentTask || !timerRunning || showCheckoutModal) {
      console.log('handleStop: No active task or already showing checkout modal');
      return;
    }
    
    // Initialize the checkout modal with current task details
    setCheckoutTaskEdit(currentTask.task || '');
    setShowCheckoutModal(true);
  };

  const handleConfirmCheckout = async () => {
    // Additional safeguards to prevent multiple checkout attempts
    if (!currentTask || !timerRunning || !showCheckoutModal) {
      console.log('handleConfirmCheckout: Invalid state for checkout');
      return;
    }
    
    try {
      setLoading(true);
      setIsCheckingOut(true); // Set checkout flag to prevent timer restoration
      isCheckingOutRef.current = true; // Also set ref for immediate access
      
      const userEmail = localStorage.getItem('userEmail');
      const empId = localStorage.getItem('userId');
      const endTimeStr = new Date().toTimeString().slice(0, 8);
      
      if (!userEmail || !empId) {
        console.error('Missing user data for stop:', { userEmail, empId });
        alert('User session expired. Please log in again.');
        navigate('/');
        return;
      }
      
      console.log('Checkout data:', { userEmail, empId, endTimeStr, updatedTask: checkoutTaskEdit });
      
      // Record the task being checked out BEFORE submitting
      if (currentTask) {
        lastCheckedOutTaskRef.current = {
          project: currentTask.project,
          start: currentTask.start,
          timestamp: Date.now()
        };
        console.log('🔒 RECORDED: Last checked out task for blocking restoration:', lastCheckedOutTaskRef.current);
      }
      
      // Submit checkout to Google Apps Script with updated task
      submitToGoogleScript({
        action: 'checkout',
        email: userEmail,
        empId: empId,
        end: endTimeStr,
        updatedTask: checkoutTaskEdit // Include the updated task description
      });

      // IMMEDIATELY reset all timer states - use flushSync to force synchronous updates
      console.log('🛑 CHECKOUT: Starting immediate state reset');
      
      // Reset timer states with explicit logging
      setTimerRunning(false);
      console.log('🛑 Set timerRunning = false');
      
      setTimerPaused(false);
      console.log('🛑 Set timerPaused = false');
      
      setElapsed(0);
      console.log('🛑 Set elapsed = 0');
      
      setPausedTime(0);
      setProject('');
      setTask('');
      setBreaks('');
      setServerStartTime('');
      setShowCheckoutModal(false);
      setCheckoutTaskEdit('');
      
      // Store current task reference before clearing it
      const taskToUpdate = currentTask;
      setCurrentTask(null);
      console.log('🛑 Set currentTask = null');
      
      console.log('🛑 CHECKOUT: All timer states reset immediately, task to update:', taskToUpdate);
      
      // Update local logs with updated task IMMEDIATELY
      const today = new Date().toISOString().split('T')[0];
      setLogs(prev => {
        const updatedLogs = {
          ...prev,
          [today]: (prev[today] || []).map(entry => 
            entry.start === taskToUpdate.start && (!entry.end || entry.end === '' || entry.end === null)
              ? { ...entry, end: endTimeStr, task: checkoutTaskEdit }
              : entry
          )
        };
        console.log('Immediately updated logs after checkout:', updatedLogs);
        return updatedLogs;
      });
      
      console.log('Task stopped and submitted to Google Script with updated task');
      
      // FORCE IMMEDIATE RE-RENDERS - Multiple strategies
      console.log('🔄 Forcing immediate UI refresh with multiple triggers');
      
      // Strategy 1: Immediate refresh trigger
      setRefreshTrigger(prev => prev + 1);
      
      // Strategy 2: Force multiple micro-tasks to ensure state propagation
      setTimeout(() => {
        console.log('🔄 Micro-task 1: Double-checking state after checkout');
        setTimerRunning(false);
        setCurrentTask(null);
        setRefreshTrigger(prev => prev + 1);
      }, 0);
      
      setTimeout(() => {
        console.log('🔄 Micro-task 2: Triple state reset');
        setTimerRunning(false);
        setCurrentTask(null);
        setElapsed(0);
        setRefreshTrigger(prev => prev + 1);
      }, 1);
      
      setTimeout(() => {
        console.log('🔄 Micro-task 3: Final state verification');
        console.log('Final checkout state check:', {
          timerRunning: false,
          currentTask: null,
          showCheckoutModal: false,
          elapsed: 0
        });
        setRefreshTrigger(prev => prev + 1);
      }, 2);
      
      // Reload timesheet data to sync with backend
      setTimeout(() => {
        loadTimesheetData();
        // Keep checkout flag active for 15 seconds to prevent timer restoration
        setTimeout(() => {
          console.log('🔓 Checkout protection period ended - allowing timer restoration');
          setIsCheckingOut(false);
          isCheckingOutRef.current = false;
          // Clear the last checked out task after 30 seconds total
          setTimeout(() => {
            console.log('🗑️ Clearing last checked out task record');
            lastCheckedOutTaskRef.current = null;
          }, 15000); // Clear after additional 15 seconds (30 seconds total)
        }, 15000); // Extended protection to 15 seconds
      }, 500); // Reduced delay to make updates appear faster
    } catch (error) {
      console.error('Error stopping task:', error);
      alert('Error stopping task');
      setIsCheckingOut(false); // Reset flag on error
      isCheckingOutRef.current = false; // Reset ref on error
      // Don't close the modal on error so user can retry
    } finally {
      setLoading(false);
    }
  };

  // Convert logs to display format
  const displayEntries = Object.entries(logs).flatMap(([date, entries]) =>
    entries.filter(entry => entry.end).map(entry => ({
      id: `${date}-${entry.start}`,
      date, // Keep ISO format (yyyy-mm-dd)
      project: entry.project,
      task: entry.task,
      startTime: entry.start.slice(0, 5),
      endTime: entry.end?.slice(0, 5) || '',
      workedSeconds: entry.end ? 
        (new Date(`2000-01-01 ${entry.end}`).getTime() - new Date(`2000-01-01 ${entry.start}`).getTime()) / 1000 : 0,
      breaks: 0
    }))
  );

  // Calculate daily totals for display
  const dailyTotals = Object.entries(logs).reduce((acc, [date, entries]) => {
    const totalSeconds = entries
      .reduce((sum, entry) => {
        if (entry.end && entry.end !== '' && entry.end !== null) {
          // Completed entry
          const start = new Date(`2000-01-01 ${entry.start}`).getTime();
          const end = new Date(`2000-01-01 ${entry.end}`).getTime();
          return sum + (end - start) / 1000;
        } else {
          // Running entry - calculate time from start to now
          const start = new Date(`2000-01-01 ${entry.start}`).getTime();
          const now = new Date();
          const currentTime = new Date(`2000-01-01 ${now.toTimeString().slice(0, 8)}`).getTime();
          return sum + (currentTime - start) / 1000;
        }
      }, 0);
    acc[date] = totalSeconds / 3600; // Convert to hours
    return acc;
  }, {} as Record<string, number>);

  // Debug daily totals
  console.log('Daily totals calculated:', dailyTotals);
  console.log('Available dates (last 7 days):', availableDates);
  console.log('All dates (for filtering):', allDates);
  console.log('Days:', days);
  console.log('Logs:', logs);
  console.log('Filter start date:', filterStartDate);

  // Filter data based on selected start date (7-day range)
  const getFilteredData = () => {
    if (!filterStartDate) {
      console.log('No filter start date, showing default last 7 days from backend');
      return { 
        filteredDays: days, 
        filteredAvailableDates: availableDates, 
        filteredLogs: logs,
        filteredDailyTotals: dailyTotals
      };
    }
    
    // Generate 7 days starting from filterStartDate
    const startDate = new Date(filterStartDate);
    const filteredDates = [];
    const filteredDayLabels = [];
    const filteredLogs: DailyLogs = {};
    
    for (let i = 0; i < 7; i++) {
      const currentDate = new Date(startDate);
      currentDate.setDate(startDate.getDate() + i);
      const isoDate = currentDate.toISOString().split('T')[0];
      
      // Always include the date in the filtered range
      filteredDates.push(isoDate);
      
      // Create a consistent day label format
      const [yyyy, mm, dd] = isoDate.split('-');
      const dayLabel = `${dd}-${mm}-${yyyy}`;
      filteredDayLabels.push(dayLabel);
      
      // Include logs for this date if they exist in the logs object
      if (logs[isoDate] && Array.isArray(logs[isoDate])) {
        filteredLogs[isoDate] = logs[isoDate];
        console.log(`Added logs for ${isoDate}:`, logs[isoDate]);
      } else {
        // Even if no logs exist for this date, include it with empty array
        filteredLogs[isoDate] = [];
        console.log(`No logs found for ${isoDate}, added empty array`);
      }
    }
    
    // Calculate daily totals for filtered logs
    const filteredDailyTotals = Object.entries(filteredLogs).reduce((acc, [date, entries]) => {
      const totalSeconds = entries
        .reduce((sum, entry) => {
          if (entry.end && entry.end !== '' && entry.end !== null) {
            // Completed entry
            const start = new Date(`2000-01-01 ${entry.start}`).getTime();
            const end = new Date(`2000-01-01 ${entry.end}`).getTime();
            return sum + (end - start) / 1000;
          } else {
            // Running entry - calculate time from start to now
            const start = new Date(`2000-01-01 ${entry.start}`).getTime();
            const now = new Date();
            const currentTime = new Date(`2000-01-01 ${now.toTimeString().slice(0, 8)}`).getTime();
            return sum + (currentTime - start) / 1000;
          }
        }, 0);
      acc[date] = totalSeconds / 3600; // Convert to hours
      return acc;
    }, {} as Record<string, number>);
    
    console.log('Filtered 7-day data:', { 
      filteredDayLabels, 
      filteredDates, 
      filteredLogs,
      filteredDailyTotals,
      startDate: filterStartDate 
    });
    
    return { 
      filteredDays: filteredDayLabels, 
      filteredAvailableDates: filteredDates, 
      filteredLogs,
      filteredDailyTotals
    };
  };

  const { filteredDays, filteredAvailableDates, filteredLogs, filteredDailyTotals } = getFilteredData();

  console.log('Final filtered data being used:', { filteredDays, filteredAvailableDates, filteredLogs });

  // Function to toggle entry expansion
  const toggleEntryExpansion = (entryId: string) => {
    setExpandedEntries(prev => {
      const newSet = new Set(prev);
      if (newSet.has(entryId)) {
        newSet.delete(entryId);
      } else {
        newSet.add(entryId);
      }
      return newSet;
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-white to-green-50">
      {/* Loading Overlay */}
      {loading && (
        <div className={styles.loadingOverlay}>
          <div className={styles.loadingSpinner}></div>
          <div className={styles.loadingMainText}>Loading Timesheet</div>
          <div className={styles.loadingSubtext}>
            Fetching your timesheet data and checking for running tasks...
          </div>
        </div>
      )}
      
    <header className="bg-white shadow-sm border-b border-gray-200 px-6 py-4 flex justify-between items-center">
  <div className="flex items-center gap-3">
    <img src="/logos.png" alt="Logo" className="h-10 w-auto object-contain" />
    <div>
      <p className="text-lg font-bold text-green-700 leading-none">EPICAL LAYOUTS PVT LTD</p>
      <p className="text-base font-semibold text-gray-600">Timesheet</p>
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


    {/* Profile Dropdown (Click-based) */}
    <div className="relative" ref={profileRef}>
      <button
        onClick={() => setIsProfileOpen(prev => !prev)}
        className="w-10 h-10 flex items-center justify-center hover:bg-green-100 rounded-full"
      >
        <User className="w-5 h-5 text-green-700" />
      </button>

      {isProfileOpen && (
        <div className="absolute right-0 mt-2 w-44 bg-white shadow-lg rounded-lg z-50">
          <button
            onClick={() => {
              navigate('/profile');
              setIsProfileOpen(false);
            }}
            className="w-full px-4 py-2 text-left text-gray-800 hover:bg-green-50 flex items-center gap-2"
          >
            <UserCircle className="w-4 h-4 text-green-600" />
            View Profile
          </button>
        </div>
      )}
    </div>

    <button
      onClick={() => navigate('/dashboard')}
      className="text-green-700 hover:bg-green-100 p-2 rounded-full transition"
    >
      <Home className="h-5 w-5" />
    </button>
  </div>
</header>



      <main className={`max-w-[95%] mx-auto py-4 px-4 ${(showCheckIn || showAddEntry) ? 'blur-sm pointer-events-none select-none' : ''}`}>
        <div className="flex flex-col gap-4">
          {/* Checkin - Top Section */}
          <Card 
            key={`checkin-${timerRunning}-${currentTask?.start || 'none'}`}
            className={`shadow-md border bg-white ${styles.runningTaskCard} flex flex-col flex-shrink-0`}
          >
            <CardHeader className="flex-shrink-0 flex flex-row items-center justify-between">
              <CardTitle>Check-In</CardTitle>
              <div className="flex items-center gap-2">
                {!timerRunning && (
                  <Button
                    onClick={() => setShowCheckIn(true)}
                    size="sm"
                    className="bg-blue-600 text-white p-2"
                    disabled={loading}
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className={styles.checkinContent}>
              {(() => {
                // Debug the render conditions
                console.log('Render check:', { 
                  timerRunning, 
                  currentTask: currentTask ? `${currentTask.project}-${currentTask.start}` : null,
                  showCheckoutModal 
                });
                return timerRunning && currentTask;
              })() ? (
                <div className={styles.checkinHorizontalBlock}>
                  <div className={styles.checkinInfoSection}>
                    <div className={styles.checkinField}>
                      <span className={styles.checkinLabel}>Project</span>
                      <div className={styles.checkinValue}>{currentTask.project}</div>
                    </div>
                    <div className={styles.checkinField}>
                      <span className={styles.checkinLabel}>Task</span>
                      <div className={`${styles.checkinValue} ${styles.taskValue}`}>
                        {currentTask.task}
                      </div>
                    </div>
                  </div>
                  <div className={styles.checkinElapsedSection}>
                    <span className={styles.checkinLabel}>Elapsed Time</span>
                    <div className={styles.checkinElapsedTime}>
                      {formatTime(calculateServerElapsed(serverStartTime) - pausedTime)}
                    </div>
                    {timerPaused && <div className={styles.checkinPausedText}>(Paused)</div>}
                  </div>
                  <div className={styles.checkinActions}>
                    <Button
                      onClick={handleStop}
                      size="sm"
                      className="bg-red-600 text-white hover:bg-red-700"
                      disabled={loading || !timerRunning || !currentTask}
                    >
                      Check Out
                    </Button>
                  </div>
                </div>
              ) : (
                <div className={styles.checkinEmpty}>
                  No task running - Click + to start a new task
                </div>
              )}
            </CardContent>
          </Card>

          {/* Weekly Schedule - Bottom Section */}
          <Card className={`shadow-lg border border-gray-200 bg-white ${styles.weeklyScheduleCard} flex flex-col`}>
            <CardHeader className="bg-white flex-shrink-0">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Weekly Schedule</CardTitle>
                  <div className="text-sm text-gray-600">9 A.M to 6 P.M timesheet data</div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <Label htmlFor="date-filter" className="text-sm font-medium">Filter by Date:</Label>
                    <Input
                      id="date-filter"
                      type="date"
                      value={filterStartDate}
                      onChange={(e) => setFilterStartDate(e.target.value)}
                      className="w-48"
                      placeholder="Select start date"
                    />
                  </div>
                  
                </div>
              </div>
            </CardHeader>
            <CardContent className={`p-4 ${styles.scheduleContainer}`}>
              {loading ? (
                <div className={styles.cardLoading}>
                  <div className={styles.cardLoadingSpinner}></div>
                  <div className={styles.cardLoadingText}>Loading schedule data...</div>
                </div>
              ) : filteredDays.length === 0 ? (
                <div className="flex items-center justify-center h-64 text-gray-500">
                  <div className="text-center">
                    <p className="text-lg mb-2">No timesheet data available</p>
                    <p className="text-sm">Please check your connection or try refreshing the page</p>
                  </div>
                </div>
              ) : (
                <div className={styles.scheduleGrid}>
                  {/* Header row */}
                  <div className={`${styles.scheduleCell} ${styles.dayHeaderCell}`}>Time</div>
                  {filteredDays.map((day, index) => {
                    // Get the corresponding ISO date from filteredAvailableDates for lookup
                    const isoDate = filteredAvailableDates[index] || '';
                    const dayTotal = filteredDailyTotals[isoDate] || 0;
                    
                    // Get day of week from ISO date
                    const dayOfWeek = isoDate ? new Date(isoDate).toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase() : '';
                      
                      return (
                        <div key={day} className={`${styles.scheduleCell} ${styles.dayHeaderCell}`}>
                          <div className="font-semibold">{day}</div>
                          <div className="text-xs text-blue-600 font-medium">{dayOfWeek}</div>
                          <div className="text-xs text-gray-600 mt-1 font-medium">
                            {dayTotal > 0 ? `${dayTotal.toFixed(1)} hours` : '0 hours'}
                          </div>
                        </div>
                      );
                    })}
                    
                    {/* Time slot rows */}
                    {timeSlots.map(slot => (
                      <React.Fragment key={slot}>
                        <div className={`${styles.scheduleCell} ${styles.timeSlotCell}`}>{slot}</div>
                        {filteredDays.map(day => (
                          <div key={day + slot} className={`${styles.scheduleCell} ${styles.dayCell}`}>
                            {/* Empty cell for time slot entries */}
                          </div>
                        ))}
                      </React.Fragment>
                    ))}
                    
                    {/* Floating timesheet entries */}
                    {Object.entries(filteredLogs).flatMap(([date, entries]: [string, TimesheetEntry[]]) => 
                      entries.map((entry, i) => {
                        // Handle both completed and running entries
                        const hasEnd = entry.end && entry.end !== null && entry.end !== '';
                        
                        // More robust check: only consider an entry "running" if there's actually a timer running
                        // and this entry matches the current task
                        const isActuallyRunning = !hasEnd && 
                                                  timerRunning && 
                                                  currentTask && 
                                                  currentTask.start === entry.start &&
                                                  currentTask.project === entry.project;
                        
                        const entryData = {
                          id: `${date}-${entry.start}-${i}`,
                          date,
                          project: entry.project,
                          task: entry.task,
                          startTime: entry.start.slice(0, 5),
                          endTime: hasEnd ? entry.end?.slice(0, 5) || '' : new Date().toTimeString().slice(0, 5),
                          isRunning: isActuallyRunning
                        };
                        
                        // Find column position
                        const col = filteredAvailableDates.indexOf(entryData.date);
                        if (col < 0) return null;
                        
                        // Calculate positioning
                        const topOffset = getTopOffset(entryData.startTime);
                        const entryHeight = entryData.isRunning 
                          ? getRunningHeight(entryData.startTime) 
                          : getHeight(entryData.startTime, entryData.endTime);
                        
                        // Column positioning
                        const columnWidth = `calc((100% - 100px) / ${filteredDays.length})`;
                        const leftPosition = `calc(100px + ${col} * ${columnWidth} + 4px)`;
                        const entryWidth = `calc(${columnWidth} - 8px)`;
                        
                        // More robust check for current running task
                        const isCurrentTask = entryData.isRunning;
                        const isExpanded = expandedEntries.has(entryData.id);
                        const shouldShowToggle = entryHeight < 50; // Show dropdown for small entries
                        
                        return (
                          <div
                            key={entryData.id}
                            className={`${styles.timesheetEntryFloat} ${isCurrentTask ? styles.running : ''} ${isExpanded ? styles.expanded : ''}`}
                            style={{
                              top: `${topOffset}px`,
                              height: `${entryHeight}px`,
                              left: leftPosition,
                              width: entryWidth,
                              backgroundColor: isCurrentTask ? '#dc2626' : getProjectColor(entryData.project)
                            }}
                            onClick={(e) => {
                              if (shouldShowToggle) {
                                e.stopPropagation();
                                toggleEntryExpansion(entryData.id);
                              }
                            }}
                          >
                            {shouldShowToggle && !isExpanded ? (
                              // Small block - show only project name
                              <>
                                <div className={styles.entryProject}>
                                  {entryData.project}
                                </div>
                                <div className={styles.entryToggle}>
                                  <ChevronDown />
                                </div>
                              </>
                            ) : (
                              // Normal or expanded - show all details
                              <>
                                <div className={`${styles.entryProject} ${isExpanded ? styles.expanded : ''}`}>
                                  {entryData.project}
                                </div>
                                <div className={`${styles.entryTask} ${isExpanded ? styles.expanded : ''}`}>
                                  {entryData.task}
                                </div>
                                <div className={styles.entryTime}>
                                  {entryData.startTime} - {entryData.isRunning ? 'Running' : entryData.endTime}
                                </div>
                                {shouldShowToggle && (
                                  <div 
                                    className={`${styles.entryToggle} ${isExpanded ? styles.expanded : ''}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleEntryExpansion(entryData.id);
                                    }}
                                  >
                                    <ChevronDown />
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        );
                      }).filter(Boolean)
                    )}
                  </div>
                )}
            </CardContent>
          </Card>
        </div>
      </main>

      {showAddEntry && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-black bg-opacity-40">
          <Card className="w-[400px] shadow-xl border border-green-300 bg-white z-50">
            <CardHeader><CardTitle>Add Completed Entry</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label className="mb-2 block">Project</Label>
                <Select value={addEntryProject} onValueChange={setAddEntryProject}>
                  <SelectTrigger><SelectValue placeholder="Select project" /></SelectTrigger>
                  <SelectContent>
                    {activeProjects.length > 0 ? (
                      activeProjects.map((proj) => (
                        <SelectItem key={proj} value={proj}>{proj}</SelectItem>
                      ))
                    ) : (
                      <SelectItem value="" disabled>No active projects available</SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Task Description</Label>
                <Textarea value={addEntryTask} onChange={(e) => setAddEntryTask(e.target.value)} placeholder="Describe your work..." 
                  className="mt-1"/>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="mb-2 block">Start Time</Label>
                  <Input 
                    type="time" 
                    value={addEntryStartTime} 
                    onChange={(e) => setAddEntryStartTime(e.target.value)} 
                  />
                </div>
                <div>
                  <Label className="mb-2 block">End Time</Label>
                  <Input 
                    type="time" 
                    value={addEntryEndTime} 
                    onChange={(e) => setAddEntryEndTime(e.target.value)} 
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <Button 
                  onClick={handleAddEntry} 
                  className="flex-1 bg-green-600 text-white"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                      Adding...
                    </>
                  ) : (
                    'Add Entry'
                  )}
                </Button>
                <Button 
                  variant="outline" 
                  onClick={() => setShowAddEntry(false)}
                  className="flex-1"
                  disabled={loading}
                >
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {showCheckoutModal && currentTask && timerRunning && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-black bg-opacity-40">
          <Card className="w-[400px] shadow-xl border border-red-300 bg-white z-50">
            <CardHeader><CardTitle>Complete Task</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label className="mb-2 block">Update Task Description</Label>
                <Textarea 
                  value={checkoutTaskEdit} 
                  onChange={(e) => setCheckoutTaskEdit(e.target.value)} 
                  placeholder="Describe what you accomplished..."
                  className="mt-1 min-h-[100px]"
                />
              </div>
              <div className="bg-gray-50 p-3 rounded">
                <div className="text-sm text-gray-600">
                  <strong>Project:</strong> {currentTask?.project}
                </div>
                <div className="text-sm text-gray-600">
                  <strong>Start Time:</strong> {currentTask?.start}
                </div>
                <div className="text-sm text-gray-600">
                  <strong>Duration:</strong> {currentTask ? formatTime(calculateServerElapsed(serverStartTime) - pausedTime) : '00:00:00'}
                </div>
              </div>
              <div className="flex gap-2">
                <Button 
                  onClick={handleConfirmCheckout} 
                  className="flex-1 bg-red-600 text-white hover:bg-red-700"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                      Checking Out...
                    </>
                  ) : (
                    'Complete & Check Out'
                  )}
                </Button>
                <Button 
                  variant="outline" 
                  onClick={() => {
                    setShowCheckoutModal(false);
                    setCheckoutTaskEdit('');
                    // Reset any other checkout-related state
                    setIsCheckingOut(false);
                  }}
                  className="flex-1"
                  disabled={loading}
                >
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {showCheckIn && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-black bg-opacity-40">
          <Card className="w-[400px] shadow-xl border border-green-300 bg-white z-50">
            <CardHeader><CardTitle>Project Check-in</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label className="mb-2 block">Project </Label>
                <Select value={project} onValueChange={setProject} >
                  <SelectTrigger><SelectValue placeholder="Select project" /></SelectTrigger>
                  <SelectContent>
                    {activeProjects.length > 0 ? (
                      activeProjects
                        .filter((proj) => typeof proj === 'string' && proj.trim() !== '')
                        .map((proj) => (
                          <SelectItem key={proj} value={proj}>{proj}</SelectItem>
                        ))
                    ) : (
                      <SelectItem value="no-projects" disabled>No active projects available</SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Task Description</Label>
                <Textarea value={task} onChange={(e) => setTask(e.target.value)} placeholder="Describe your work..."
                className="mt-1" />
              </div>
              <div className="flex gap-2">
                <Button 
                  onClick={handleCheckIn} 
                  className="flex-1 bg-green-600 text-white"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                      Starting...
                    </>
                  ) : (
                    'Start Task'
                  )}
                </Button>
                <Button 
                  variant="outline" 
                  onClick={() => setShowCheckIn(false)}
                  className="flex-1"
                  disabled={loading}
                >
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}