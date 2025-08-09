import React, { useEffect, useState } from 'react';
import { Bell, Home, User, UserCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import RequireLogin from '@/components/ui/RequireLogin';
import NotAuthorized from './NotAuthorized';

interface Achievement {
  no: number;
  title: string;
  description: string;
  link: string;
  image?: string; // base64 version
}
const WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbwy0J3aWf94tJWwhvaBqBqo1osiHAQAhX-qwcRAQuBq6vYWQvMgLf3e2V-QK-P0JbM2/exec';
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
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);

  useEffect(() => {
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
      })
      .catch((err) => console.error('Failed to fetch achievements:', err));
  }, []);
  const fetchThumbnail = async () => {
    try {
      const res = await fetch(`${WEB_APP_URL}?action=getThumbnail`);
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
  
    useEffect(() => {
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

      {/* Cover */}
      <section
        className="relative h-[70vh] w-full bg-cover bg-center flex items-center justify-center overflow-hidden"
        style={{ backgroundImage: `url(${thumbnailUrl || '/cover_default.jpg'})` }}

      >
        <div className="absolute inset-0 bg-gradient-to-br from-black/60 via-black/40 to-black/60" />
        <div className="relative z-10 text-center px-6 max-w-5xl">
          <h1 className="text-5xl md:text-7xl font-bold mb-8 text-white drop-shadow-2xl leading-tight">
            Our Company Achievements
          </h1>
          <p className="text-xl md:text-2xl text-white/90 drop-shadow-lg leading-relaxed">
            Celebrating milestones, innovation, and excellence that define our journey toward success.
          </p>
        </div>
      </section>

      {/* Achievements */}
  
<div className="py-10 px-4 max-w-6xl mx-auto">
  <h2 className="text-3xl font-bold text-center mb-10 text-green-800">Our Achievements</h2>

  {achievements.length === 0 ? (
    <p className="text-center text-gray-500 italic">No achievements yet.</p>
  ) : (
    <div className="space-y-12">
      {achievements.map((item, idx) => {
        const isEven = idx % 2 === 1;
        return (
          <div
            key={idx}
            className={`flex flex-col md:flex-row items-center md:items-stretch gap-0 md:gap-8 ${
              isEven ? 'md:flex-row-reverse' : ''
            }`}
          >
            <div className="flex-1 flex items-center justify-center">
              {item.image ? (
                <img
                  src={item.image}
                  alt={item.title}
                  className="w-full md:w-[400px] h-[250px] object-contain rounded-xl shadow"
                />
              ) : (
                <div className="w-full md:w-[400px] h-[250px] bg-gray-200 flex items-center justify-center text-gray-500 italic rounded-xl shadow">
                  No image available
                </div>
              )}
            </div>
            <div className="flex-1 flex flex-col justify-center px-2 py-4 md:py-0">
              <h3 className="text-2xl font-bold text-green-800 mb-2">{item.title}</h3>
              <p className="text-gray-700 text-base whitespace-pre-line mb-4">{item.description}</p>
              {/* Add any action buttons here if needed */}
            </div>
          </div>
        );
      })}
    </div>
  )}
</div>


    </div>
  );
};

export default EmployeeCompanyAchievements;