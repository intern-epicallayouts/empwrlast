import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Download, Upload, Database, Calendar, AlertCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';

const getLastDayOfMonth = (date: Date) => {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0);
};

const BackupRestore = () => {
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [sheets, setSheets] = useState<{ name: string; id: string; createdDate: string; csvLink: string }[]>([]);
  const { toast } = useToast();

  useEffect(() => {
    // JSONP fetch for Google Sheets files
    const callbackName = 'jsonpCallback_' + Math.random().toString(36).substring(2, 15);
    window[callbackName] = function(data) {
      if (Array.isArray(data)) {
        setSheets(data);
      } else {
        setSheets([]);
      }
      // Clean up
      delete window[callbackName];
      document.body.removeChild(script);
    };
    const script = document.createElement('script');
    script.src = `https://script.google.com/macros/s/AKfycbyaVKOzXaBSe69T3XsMxw5PLOgm08QrYGBedD_RUaCCwykbAf_6qwS5616gXmdgnzQT/exec?callback=${callbackName}`;
    script.onerror = function() {
      toast({
        title: 'Error',
        description: 'Failed to fetch Google Sheets files.',
        variant: 'destructive',
      });
      delete window[callbackName];
      document.body.removeChild(script);
    };
    document.body.appendChild(script);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast]);

  const handleBackup = async () => {
    setIsBackingUp(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 2000));
      const newDate = format(getLastDayOfMonth(new Date()), 'MMMM dd, yyyy');
      setBackups(prev => [
        { date: newDate, size: '2.5 MB', type: 'Manual' },
        ...prev.filter(b => !b.date.includes(format(new Date(), 'MMMM'))),
      ]);
      toast({
        title: 'Backup Created',
        description: 'Monthly timesheet backup has been created successfully.',
      });
    } catch (error) {
      toast({
        title: 'Backup Failed',
        description: 'Failed to create backup. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsBackingUp(false);
    }
  };

  const handleRestore = async () => {
    setIsRestoring(true);
    try {
      window.open('https://docs.google.com/spreadsheets/d/1B2M8uG13H1j8HdTyaVZFN-oeeLxN145IlZctOy7ehSs/edit?gid=0#gid=0', '_blank');
    } finally {
      setIsRestoring(false);
    }
  };

  // Remove latestBackup logic since we're showing sheets, not backups

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-card-foreground">Monthly Timesheet Backup</h2>
        <p className="text-muted-foreground mt-1">Automatically backs up at the end of each month</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Backup Section */}
        <Card className="flex flex-col h-full">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Download className="h-5 w-5 text-green-600" />
              Monthly Backup
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 flex flex-col flex-1 justify-between">
            <div>
              <p className="text-sm text-muted-foreground">
                View and download all employee data and monthly timesheet backups from our Google Drive folder.
              </p>
              {/* Removed Last backup: latestBackup since latestBackup is not defined */}
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Calendar className="h-4 w-4 text-green-600" />
                {/* You can add other info here if needed */}
              </div>
            </div>
            <div className="mt-auto">
              <a
                href="https://drive.google.com/drive/folders/1a45XVY3FuEITw3GJWWecoBmX3z4g8y53?usp=drive_link"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-block text-center bg-green-600 hover:bg-green-700 text-white py-2 px-4 rounded transition"
              >
                Visit Monthly Backup
              </a>
            </div>
          </CardContent>
        </Card>

        {/* Restore Section */}
        <Card className="flex flex-col h-full">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5 text-green-600" />
              Restore Database
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 flex flex-col flex-1 justify-between">
            <div>
              <p className="text-sm text-muted-foreground">
                Restore the database from a saved monthly backup file.
              </p>
              <div className="flex items-center gap-2 p-3 bg-yellow-50 dark:bg-yellow-950 rounded-md">
                <AlertCircle className="h-4 w-4 text-yellow-600" />
                <span className="text-sm text-yellow-800 dark:text-yellow-200">
                  Redirected to the TIMESHEET
                </span>
              </div>
            </div>
            <div className="mt-auto">
              <Button
                onClick={handleRestore}
                disabled={isRestoring}
                className="w-full bg-green-600 hover:bg-green-700 text-white"
              >
                {isRestoring ? 'Restoring...' : 'Choose Backup File'}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Google Sheets Backups */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5 text-green-600" />
            Google Sheets in Backup Folder
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {sheets.length === 0 ? (
              <div className="text-muted-foreground p-3">No Google Sheets found.</div>
            ) : (
              sheets.map((sheet, index) => (
                <div
                  key={index}
                  className="flex flex-col md:flex-row md:items-center justify-between p-3 bg-muted rounded-md gap-2"
                >
                  <div>
                    <p className="font-medium text-card-foreground">{sheet.name}</p>
                    <p className="text-xs text-muted-foreground">Created: {format(new Date(sheet.createdDate), 'PPP')}</p>
                  </div>
                  <a
                    href={sheet.csvLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="border border-green-600 text-green-700 hover:bg-green-100 rounded px-4 py-2 text-sm transition"
                    style={{ minWidth: '90px', textAlign: 'center', display: 'inline-block' }}
                  >
                    Download CSV
                  </a>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default BackupRestore;
