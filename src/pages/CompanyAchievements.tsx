import React, { useEffect, useState } from 'react';
import { Bell, Home, User, UserCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import RequireLogin from '@/components/ui/RequireLogin';
import NotAuthorized from './NotAuthorized';
import { Loader2 } from 'lucide-react';

interface Achievement {
  no: number;
  title: string;
  description: string;
  link: string;
  image?: string; // base64 version
}
const WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbwy0J3aWf94tJWwhvaBqBqo1osiHAQAhX-qwcRAQuBq6vYWQvMgLf3e2V-QK-P0JbM2/exec';
const THUMBNAIL_API_URL = 'https://script.google.com/macros/s/AKfycby7CJk7OuKgvfln7Ihcqra4MJa1MkeLFP0KaPuqhcofv2AR1S8vH5T9MpyhUSPtfZmZ/exec';

const EmployeeCompanyAchievements = () => {
  if (!localStorage.getItem('userEmail')) return <RequireLogin />;
  const userRole = localStorage.getItem('userRole');
  if (userRole !== 'employee') {
    return <NotAuthorized />;
  }
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const navigate = useNavigate();
  const [thumbnailUrl, setThumbnailUrl] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [coverTitle, setCoverTitle] = useState("Celebrating Our Wins");
  const [coverText, setCoverText] = useState("A journey of dedication, passion, and purpose.");
  const [coverImage, setCoverImage] = useState("/cover_default.jpg");

  useEffect(() => {
    setLoading(true);
    fetch(
      'https://script.google.com/macros/s/AKfycbzNolePmKWwj8hR1Tg5kaOOHSExinucKdthhpZAPxOXc1sa5S6sZ61VdJVDx8QXY5lC/exec?action=getAllAchievements'
    )
      .then((res) => res.json())
      .then(async (data: Achievement[]) => {
        const updated = await Promise.all(
  data.map(async (item) => {
    const fileIdMatch = item.link.match(/\/d\/([^/]+)/);
    if (!fileIdMatch) {
      console.warn('Invalid link format:', item.link);
      return { ...item, image: '' };
    }

    const fileId = fileIdMatch[1];

    try {
      const res = await fetch(
        `https://script.google.com/macros/s/AKfycbzNolePmKWwj8hR1Tg5kaOOHSExinucKdthhpZAPxOXc1sa5S6sZ61VdJVDx8QXY5lC/exec?action=getImage&id=${fileId}`
      );
      console.log(res);
      const base64 = await res.text();
      return {
        ...item,
        image: `data:image/png;base64,${base64}`,
      };
    } catch (err) {
      console.error('Image fetch failed for:', item.title, err);
      return { ...item, image: '' };
    }
  })
);

        setAchievements(updated);
        setLoading(false);
      })
      .catch((err) => console.error('Failed to fetch achievements:', err));
      
  }, []);
  

const jsonp = (url: string): Promise<any> => {
  return new Promise((resolve, reject) => {
    const callbackName = 'jsonp_callback_' + Math.round(100000 * Math.random());
    (window as any)[callbackName] = (data: any) => {
      delete (window as any)[callbackName];
      document.head.removeChild(script);
      resolve(data);
    };

    const script = document.createElement('script');
    script.src = `${url}${url.includes('?') ? '&' : '?'}callback=${callbackName}`;
    script.onerror = reject;
    document.head.appendChild(script);
  });
};

const fetchThumbnail = async () => {
  try {
    const res = await fetch(`${"https://script.google.com/macros/s/AKfycbwy0J3aWf94tJWwhvaBqBqo1osiHAQAhX-qwcRAQuBq6vYWQvMgLf3e2V-QK-P0JbM2/exec"}?action=getThumbnail`);
    const data = await res.json();
    const link = data.link;

    const fileIdMatch = link?.match(/\/d\/([^/]+)/);
    const fileId = fileIdMatch ? fileIdMatch[1] : null;

    if (!fileId) {
      console.warn("No valid fileId found in thumbnail link");
      return;
    }

    const imageRes = await fetch(`${WEB_APP_URL}?action=getImage&id=${fileId}`);
    const base64 = await imageRes.text();

    setThumbnailUrl(`data:image/png;base64,${base64}`);
  } catch (err) {
    console.error("Failed to fetch thumbnail:", err);
  }
};

const fetchCoverText = async () => {
  try {
    console.log('Fetching cover text...');
    const data = await jsonp(`${THUMBNAIL_API_URL}?action=getThumbnail`);
    console.log('Cover text response:', data);
    
    if (data && data.title && data.text) {
      console.log('Setting cover text:', { title: data.title, text: data.text });
      setCoverTitle(data.title);
      setCoverText(data.text);
    } else {
      console.warn('Invalid cover text data:', data);
    }
  } catch (err) {
    console.error("Failed to fetch cover text:", err);
  }
};

  useEffect(() => {
  fetchCoverText();
  fetchThumbnail();
}, []);
  
  
return (
  <div className="min-h-screen bg-gradient-to-br from-background via-muted/20 to-primary/5">
    {/* Header */}
    <header className="bg-white shadow-sm border-b border-gray-200 px-6 py-4 flex justify-between items-center">
      <div className="flex items-center gap-3">
        <img src="/logos.png" alt="Logo" className="h-10 w-auto object-contain" />
        <div>
          <p className="text-lg font-bold text-green-700 leading-none">EPICAL LAYOUTS PVT LTD</p>
          <p className="text-base font-semibold text-gray-600">Company Achievements</p>
        </div>
      </div>
      <div className="flex items-center space-x-6">
        <span className="text-lg font-bold text-green-700">EMPWR</span>
        <button onClick={() => navigate('/notifications')} className="text-green-800 hover:text-green-900">
          <Bell className="h-5 w-5" />
        </button>
        <div className="relative">
          <button
            onClick={() => setIsProfileOpen(!isProfileOpen)}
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
          className="w-10 h-10 flex items-center justify-center text-green-700 hover:bg-green-100 rounded-full"
          aria-label="Dashboard"
        >
          <Home className="w-5 h-5" />
        </button>
      </div>
    </header>
    {/* Loading Spinner */}
    <div className="flex-1 flex flex-col">
      {loading ? (
        <div className="flex min-h-screen items-center justify-center">
          <div className="flex flex-col items-center">
          <Loader2 className="h-12 w-12 text-green-600 animate-spin mb-4" />
          <span className="text-green-700 font-semibold text-lg">Loading achievements...</span>
        </div>
      </div>
      ) : (
        <>
{/* Cover Section */}
<section className="relative h-[70vh] w-full flex items-center justify-center overflow-hidden">
  <img 
    src={thumbnailUrl || coverImage} 
    alt="Cover Image" 
    className="absolute inset-0 w-full h-full object-cover"
  />
  <div className="absolute inset-0 bg-gradient-to-br from-black/60 via-black/40 to-black/60" />
  <div className="relative z-10 text-left px-6 max-w-4xl">
    <h1 className="text-5xl md:text-6xl font-bold mb-6 text-primary-foreground drop-shadow-2xl">
      {coverTitle}
    </h1>
    <p className="text-xl md:text-2xl text-primary-foreground/90 drop-shadow-lg mb-8 leading-relaxed">
      {coverText}
    </p>
  </div>
</section>

        {/* Achievements */}
        <div className="py-20 px-6 max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-green-800 mb-4">Our Achievements</h2>
            <p className="text-xl text-gray-600">Celebrating our greatest milestones and accomplishments</p>
          </div>
          {achievements.length === 0 ? (
            <p className="text-center text-gray-500 italic">No achievements yet.</p>
          ) : (
            <div className="space-y-24">
              {achievements.map((item, idx) => {
                const isEven = idx % 2 === 1;
                return (
                  <div
                    key={idx}
                    className={
                      item.image
                        ? `flex flex-col lg:flex-row items-center ${isEven ? 'lg:flex-row-reverse' : ''}`
                        : 'flex flex-col items-center text-center px-6 py-12'
                    }
                  >
                    {/* Image section */}
                    {item.image && (
                      <div className="w-full lg:w-1/2 relative group">
                        <img
                          src={item.image}
                          alt={item.title}
                          className="w-full h-80 lg:h-96 object-cover rounded-xl shadow transition-transform duration-500 group-hover:scale-105"
                          onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            target.src =
                              'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAwIiBoZWlnaHQ9IjMwMCIgdmlld0JveD0iMCAwIDQwMCAzMDAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxyZWN0IHdpZHRoPSI0MDAiIGhlaWdodD0iMzAwIiBmaWxsPSIjRjNGNEY2Ii8+CjxwYXRoIGQ9Ik0xNzUgMTI1SDIyNVYxNzVIMTc1VjEyNVoiIGZpbGw9IiM5Q0EzQUYiLz4KPC9zdmc+';
                            target.alt = 'Image unavailable';
                          }}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                      </div>
                    )}
                    {/* Content section */}
                    <div className={`w-full ${item.image ? 'lg:w-1/2 p-8 lg:p-12' : 'max-w-3xl py-4'}`}>
                      <h3 className="text-3xl lg:text-4xl font-bold text-green-800 mb-6 leading-tight">
                        {item.title}
                      </h3>
                      <p className="text-lg text-gray-700 mb-8 leading-relaxed whitespace-pre-line">
                        {item.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </>
    )}
    </div>
  </div>
);
}
export default EmployeeCompanyAchievements;