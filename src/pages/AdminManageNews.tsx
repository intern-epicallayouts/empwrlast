import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Trash2, Plus, Home, Bell, User, UserCircle, Loader2 } from 'lucide-react';
import NotAuthorized from './NotAuthorized';
import RequireLogin from '@/components/ui/RequireLogin';


type NewsItem = {
  id?: string;
  title: string;
  content: string;
  file: string;
  fileType: string;
  link?: string;
};

const GAS_ENDPOINT = 'https://script.google.com/macros/s/AKfycby6Qq-_O6XmVnKdnRB7VRwtmZZ0lMl1RyoPSqJ2eSIyDRxb4aSSaq2XCAfIfq5Dz6HRwA/exec';

const ManageNews = () => {
  const userEmail = localStorage.getItem('userEmail');
  
  if (!userEmail) {
    return <RequireLogin />;
  }
  const userRole = localStorage.getItem('userRole');
  if (userRole === 'employee') {
    return <NotAuthorized />;
  }
  const navigate = useNavigate();
  const [newsList, setNewsList] = useState<NewsItem[]>([]);
  const [newNews, setNewNews] = useState<NewsItem>({
    title: '',
    content: '',
    file: '',
    fileType: '',
  });
  const [fileObject, setFileObject] = useState<File | null>(null);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [isDeleting, setIsDeleting] = useState<string | null>(null); // Track which item is being deleted
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setIsProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const fetchNews = async () => {
      setIsLoading(true);
      try {
        const res = await fetch(`${GAS_ENDPOINT}?action=getAllNews`);
        const data = await res.json();
        
        if (!Array.isArray(data)) {
          console.error("Unexpected response:", data);
          return;
        }

        const updated = data.map((item: any) => ({
          id: item.id,
          title: item.title,
          content: item.description,
          file: item.link,
          fileType: item.link.includes('.pdf') ? 'pdf' : 'image',
        }));

        setNewsList(updated);
      } catch (err) {
        console.error("Failed to fetch news:", err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchNews();
  }, []);

  const handleInputChange = (field: keyof NewsItem, value: string) => {
    setNewNews((prev) => ({ ...prev, [field]: value }));
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileObject(file);

    const reader = new FileReader();
    reader.onloadend = () => {
      if (reader.result) {
        const fileType = file.type.includes('pdf') ? 'pdf' : 'image';
        setNewNews((prev) => ({
          ...prev,
          file: reader.result as string,
          fileType,
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const addNewsItem = async () => {
  if (!newNews.title || !newNews.content) {
    return alert('Please fill the title and news content.');
  }

  setIsUploading(true);

  // Prepare payload
  const payload: any = {
    action: 'uploadNews',
    title: newNews.title,
    description: newNews.content,
  };

  if (newNews.file && fileObject) {
    const base64 = newNews.file.split(',')[1];
    payload.fileBase64 = base64;
    payload.fileName = fileObject.name;
  }
  try {
    const response = await fetch(GAS_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });

    const result = await response.json();

    if (result.status !== 'success') {
      alert(result.message || 'Upload failed');
      return;
    }

    const fileType = result.link && result.link.includes('.pdf') ? 'pdf' : (result.link ? 'image' : '');

    const added = {
      id: result.id,
      title: result.title,
      content: result.description,
      file: result.link || '',
      fileType,
    };

    setNewsList((prev) => [...prev, added]);
    setNewNews({ title: '', content: '', file: '', fileType: '' });
    setFileObject(null);
  } catch (err) {
    console.error(err);
    alert('An error occurred while uploading news.');
  } finally {
    setIsUploading(false);
  }
};

  

  const deleteNewsItem = async (index: number) => {
    const item = newsList[index];
    if (!item.id) return alert("Missing news ID");

    setIsDeleting(item.id);
    try {
      const res = await fetch(GAS_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
        },
        body: JSON.stringify({
          action: 'deleteNews',
          id: item.id,
        }),
      });

      const result = await res.json();
      if (result.status === 'deleted') {
        const updated = newsList.filter((_, i) => i !== index);
        setNewsList(updated);
      } else {
        alert(result.error || 'Delete failed');
      }
    } catch (err) {
      console.error(err);
      alert('An error occurred while deleting the news.');
    } finally {
      setIsDeleting(null);
    }
  };

 

   if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col">
        <header className="bg-white shadow-sm border-b border-gray-200 px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <img src="/logos.png" alt="Logo" className="h-10 w-auto object-contain" />
            <div>
              <p className="text-lg font-bold text-green-700 leading-none">EPICAL LAYOUTS PVT LTD</p>
              <p className="text-base font-semibold text-gray-600">Manage News</p>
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
                      navigate('/admin/profile');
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
              onClick={() => navigate('/admin')}
              className="w-10 h-10 flex items-center justify-center text-green-700 hover:bg-green-100 rounded-full"
              aria-label="Dashboard"
            >
              <Home className="w-5 h-5" />
            </button>
          </div>
        </header>
        <div className="flex-1 flex flex-col items-center justify-center">
          <Loader2 className="h-12 w-12 text-green-600 animate-spin mb-4" />
          <span className="text-green-700 font-semibold text-lg">Loading news...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b border-gray-200 px-6 py-4 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <img src="/logos.png" alt="Logo" className="h-10 w-auto object-contain" />
          <div>
            <p className="text-lg font-bold text-green-700 leading-none">EPICAL LAYOUTS PVT LTD</p>
            <p className="text-base font-semibold text-gray-600">Manage News</p>
          </div>
        </div>
        <div className="flex items-center space-x-6">
          <span className="text-lg font-bold text-green-700">EMPWR</span>
          <button
            onClick={() => navigate('/admin/notifications')}
            className="relative text-green-800 hover:text-green-900"
          >
            <Bell className="h-5 w-5" />
          </button>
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
                    navigate('/admin/profile');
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
            onClick={() => navigate('/admin')}
            className="w-10 h-10 flex items-center justify-center text-green-700 hover:bg-green-100 rounded-full"
            aria-label="Dashboard"
          >
            <Home className="w-5 h-5" />
          </button>
        </div>
      </header>
      <section className="bg-white px-6 py-6 rounded-xl shadow-md space-y-6 mx-4 mt-6">
        <h2 className="text-xl font-semibold text-green-700 border-b pb-2">Add New News</h2>
        <div className="grid md:grid-cols-2 gap-6">
          <div className="col-span-2">
            <label className="text-sm text-gray-700 font-medium">Title</label>
            <Input
              value={newNews.title}
              onChange={(e) => handleInputChange('title', e.target.value)}
              placeholder="Enter news title"
              className="rounded-xl mt-1"
            />
          </div>
          <div className="col-span-2">
            <label className="text-sm text-gray-700 font-medium">
              Upload Image / PDF <span className="text-gray-400">(optional)</span>
            </label>
            <input
              type="file"
              accept="image/*,application/pdf"
              onChange={handleFileUpload}
              className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
            />
            {newNews.file && newNews.fileType === 'image' && (
              <img src={newNews.file} alt="Preview" className="mt-3 h-32 rounded-md object-cover" />
            )}
            {newNews.file && newNews.fileType === 'pdf' && (
              <embed src={newNews.file} type="application/pdf" className="mt-3 w-full h-48 rounded-md" />
            )}
          </div>
          <div className="col-span-2">
            <label className="text-sm text-gray-700 font-medium">News Content</label>
            <textarea
              rows={4}
              className="w-full border rounded-xl px-4 py-2 text-sm mt-1"
              value={newNews.content}
              onChange={(e) => handleInputChange('content', e.target.value)}
              placeholder="Write full news content..."
            ></textarea>
          </div>
        </div>
        <div className="text-right">
          <Button 
            onClick={addNewsItem} 
            className="bg-green-600 hover:bg-green-700 text-white rounded-full"
            disabled={isUploading}
          >
            {isUploading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Uploading...
              </>
            ) : (
              <>
                <Plus className="w-4 h-4 mr-2" /> 
                Add News
              </>
            )}
          </Button>
        </div>
      </section>
      <section className="space-y-4 px-6 py-6">
        <h2 className="text-xl font-semibold text-green-700 border-b pb-2">Added News</h2>
        {newsList.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-500">No news items added yet</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {newsList.map((item, idx) => (
              <Card key={idx} className="shadow-sm hover:shadow-md transition rounded-xl border border-gray-200 bg-white">
                <CardContent className="p-4 space-y-3">
                  <h3 className="text-lg font-bold text-green-700">{item.title}</h3>
                  <p className="text-sm text-gray-700 whitespace-pre-line">{item.content}</p>
                  <div className="flex justify-end">
                    <Button
                      variant="destructive"
                      onClick={() => deleteNewsItem(idx)}
                      className="text-sm bg-red-600 hover:bg-red-700 rounded-full"
                      disabled={isDeleting === item.id}
                    >
                      {isDeleting === item.id ? (
                        <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4 mr-1" />
                      )}
                      {isDeleting === item.id ? 'Removing...' : 'Remove'}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
export default ManageNews;