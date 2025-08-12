import React, { useState, useEffect, useRef, ReactNode } from 'react';
import { Pencil, Trash2, Plus, Bell, User, UserCircle, Home } from 'lucide-react';
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useNavigate } from 'react-router-dom';
import RequireLogin from '@/components/ui/RequireLogin';
import NotAuthorized from './NotAuthorized';
import { Loader2 } from 'lucide-react';

interface Achievement {
  text: ReactNode;
  no: number;
  title: string;
  description: string;
  link: string;
  imageUrl?: string;
  imageId?: string;
}

const WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbwy0J3aWf94tJWwhvaBqBqo1osiHAQAhX-qwcRAQuBq6vYWQvMgLf3e2V-QK-P0JbM2/exec';
const THUMBNAIL_API_URL = 'https://script.google.com/macros/s/AKfycby7CJk7OuKgvfln7Ihcqra4MJa1MkeLFP0KaPuqhcofv2AR1S8vH5T9MpyhUSPtfZmZ/exec';

const AdminCompanyAchievements = () => {
  if (!localStorage.getItem('userEmail')) return <RequireLogin />;
  const userEmail = localStorage.getItem('userEmail');
  const userRole = localStorage.getItem('userRole');
  if (!userEmail) {
    return <RequireLogin />;
  }
  if (userRole === 'employee') {
    return <NotAuthorized />;
  }

  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [newAchievement, setNewAchievement] = useState({ title: '', text: '', imageUrl: '', file: null as File | null });
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [coverTitle, setCoverTitle] = useState("Celebrating Our Wins");
  const [coverText, setCoverText] = useState("A journey of dedication, passion, and purpose.");
  const [coverImage, setCoverImage] = useState("/cover_default.jpg");
  const [coverEditOpen, setCoverEditOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const [thumbnailUrl, setThumbnailUrl] = useState<string>('');
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  function jsonp(url: string): Promise<any> {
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
  }

  // Fetch achievements and decode images
  useEffect(() => {
    const fetchAchievements = async () => {
      setLoading(true);
      try {
        const res = await fetch(`${WEB_APP_URL}?action=getAllAchievements`);
        const data: Achievement[] = await res.json();

        const updated = await Promise.all(data.map(async (item) => {
        const fileIdMatch = item.link.match(/\/d\/([^/]+)/);
        const fileId = fileIdMatch ? fileIdMatch[1] : null;
        if (!fileId) return { ...item, imageUrl: '', text: item.description };

        try {
          const res = await fetch(`${WEB_APP_URL}?action=getImage&id=${fileId}`);
          const base64 = await res.text();
          return {
            ...item,
            imageUrl: `data:image/png;base64,${base64}`,
            imageId: fileId,
            text: item.description, // ✅ MAPPING HERE
          };
        } catch {
          return { ...item, imageUrl: '', imageId: fileId, text: item.description };
        }
      }));

        setLoading(false);
        setAchievements(updated.reverse());
      } catch (err) {
        console.error("Failed to fetch achievements:", err);
      }
    };

    fetchAchievements();
  }, []);

  // Upload new achievement
  const uploadAchievement = async ({ title, text, file }: { title: string, text: string, file: File }) => {
    const reader = new FileReader();
    return new Promise((resolve, reject) => {
      reader.onload = async () => {
        const base64 = (reader.result as string).split(',')[1];
        try {
          const res = await fetch(WEB_APP_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({
              action: 'uploadAchievement',
              title,
              description: text,
              fileName: file.name,
              fileBase64: base64,
            }),
          });
          const result = await res.json();
          resolve(result);
        } catch (err) {
          reject(err);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  // Delete achievement
  const deleteAchievement = async (link: string, index: number) => {
    if (!window.confirm("Are you sure you want to delete this achievement?")) return;
    try {
      setActionLoading(true);
      await fetch(WEB_APP_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'deleteAchievement', link }),
      });
      setAchievements(prev => prev.filter((_, i) => i !== index));
    } catch (err) {
      console.error("Delete failed:", err);
    }
    finally {
    setActionLoading(false); // ✅ End loading
  }
  };

  // Add new achievement
  const handleAddAchievement = async () => {
    if (!newAchievement.title || !newAchievement.text || !newAchievement.file) return;
    try {
      setActionLoading(true);
      const result = await uploadAchievement({
        title: newAchievement.title,
        text: newAchievement.text,
        file: newAchievement.file,
      });

      if ((result as any).status === 'success') {
        window.location.reload();
      }
    } catch (err) {
      console.error("Upload failed:", err);
    }
    finally {
    setActionLoading(false);
    }
  };

  // Image upload handler
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, isCover = false) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const url = URL.createObjectURL(file);

    if (isCover) {
      setCoverImage(url);
    } else {
      setNewAchievement(prev => ({ ...prev, imageUrl: url, file }));
    }
  };

  // Close profile dropdown when clicked outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setIsProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);
  function handleDelete(index: number): void {
    const ach = achievements[index];
    if (!ach) return;

    deleteAchievement(ach.link, index);
  }

  // Thumbnail fetch logic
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




  const handleThumbnailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
  const file = e.target.files?.[0];
  if (file) setThumbnailFile(file);
};
  const updateThumbnail = async () => {
  if (!thumbnailFile) {
    alert("Please select an image first.");
    return;
  }
  setActionLoading(true);

   
  const reader = new FileReader();

  reader.onload = async () => {
    const base64 = (reader.result as string).split(',')[1];

    try {
      setActionLoading(true);
      const res = await fetch(WEB_APP_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'updateThumbnail',
          fileName: thumbnailFile.name,
          fileBase64: base64,
        }),
      });

      const result = await res.json();
      if (result.status === 'success') {
        await fetchThumbnail(); // <--- ✅ Refetch and update state
        alert('Cover image updated!');
        setCoverEditOpen(false);
      }
      else {
        alert('Thumbnail update failed.');
      }
    } catch (err) {
      console.error("Thumbnail upload error:", err);
    }
    finally {
      setActionLoading(false); // ✅ End loading
    }
  };

  reader.readAsDataURL(thumbnailFile);
};


  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-muted/20 to-admin-primary/5">
      {actionLoading && (
      <div className="fixed inset-0 bg-black/40 z-[9999] flex items-center justify-center">
        <div className="bg-white p-6 rounded-lg flex flex-col items-center gap-3 shadow-lg">
          <Loader2 className="h-8 w-8 text-green-600 animate-spin" />
          <span className="text-green-700 font-semibold">Processing...</span>
        </div>
      </div>
    )}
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
      
                <button
        onClick={() => navigate('/admin/notifications')}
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

    {/* Edit Dialog */}
    <Dialog open={coverEditOpen} onOpenChange={setCoverEditOpen}>
      <DialogTrigger asChild>
        <Button variant="hero" size="lg" className="shadow-2xl">
          <Pencil className="w-5 h-5" />
          Edit Cover Section
        </Button>
      </DialogTrigger>

      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Cover Section</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Title */}
          <Input
            placeholder="Cover Title"
            value={coverTitle}
            onChange={(e) => setCoverTitle(e.target.value)}
          />

          {/* Description */}
          <Textarea
            placeholder="Cover Description"
            value={coverText}
            onChange={(e) => setCoverText(e.target.value)}
            className="min-h-[100px]"
          />

          {/* Upload Input */}
          <div>
            <label className="block text-sm font-medium mb-2">Cover Image</label>
            <Input 
              type="file" 
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) setThumbnailFile(file);
              }}
            />
          </div>

          {/* Save Button */}
          <Button 
  onClick={async () => {
    setActionLoading(true);

    try {
      // First update the text
      const textUpdateData = await jsonp(
        `${THUMBNAIL_API_URL}?action=updateThumbnail&title=${encodeURIComponent(coverTitle)}&text=${encodeURIComponent(coverText)}`
      );

      if (textUpdateData.status === 'success') {
        // Only handle image upload if a file was selected
        if (thumbnailFile) {
          const reader = new FileReader();
          reader.onload = async () => {
            const base64 = (reader.result as string).split(',')[1];
            try {
              const res = await fetch(WEB_APP_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify({
                  action: 'updateThumbnail',
                  fileName: thumbnailFile.name,
                  fileBase64: base64,
                }),
              });

              const result = await res.json();
              if (result.status === 'success') {
                await fetchThumbnail();
              } else {
                console.warn("Image upload failed");
              }
            } catch (err) {
              console.error("Upload error:", err);
            }
          };
          reader.readAsDataURL(thumbnailFile);
        }
        
        alert('Cover section updated successfully!');
        setCoverEditOpen(false);
      } else {
        alert('Failed to update cover text.');
      }
    } catch (err) {
      console.error("Update error:", err);
      alert("Failed to update cover section.");
    } finally {
      setActionLoading(false);
    }
  }} 
  variant="admin"
  className="w-full"
>
  Save Changes
</Button>

        </div>
      </DialogContent>
    </Dialog>
  </div>
</section>



      {/* Achievements List */}
      <div className="py-20 px-6 max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-4xl font-bold text-foreground mb-4">Company Achievements</h2>
          <p className="text-xl text-muted-foreground">Manage and showcase your company's greatest accomplishments</p>
        </div>

        <div className="space-y-24">
          {achievements.map((achievement, index) => (
  <div
    key={index}
    className={
      achievement.imageUrl
        ? `flex flex-col lg:flex-row items-center ${
            index % 2 !== 0 ? 'lg:flex-row-reverse' : ''
          }`
        : 'flex flex-col items-center text-center px-6 py-12'
    }
  >
    {/* Image section - only if imageUrl exists */}
    {achievement.imageUrl && (
      <div className="w-full lg:w-1/2 relative group">
        <img
          src={achievement.imageUrl}
          alt={achievement.title}
          className="w-full h-80 lg:h-96 object-cover transition-transform duration-500 group-hover:scale-105"
          onError={(e) => {
            const target = e.target as HTMLImageElement;
            
            // Check if we've already shown the placeholder to prevent infinite loops
            if (target.src.includes('data:image/svg+xml') || target.dataset.fallbackComplete === 'true') {
              return;
            }
            
            // Try alternative URL formats if we have an imageId
            if (achievement.imageId && !target.dataset.fallbackComplete) {
              const currentUrl = target.src;
              let nextUrl = '';
              
              if (currentUrl.includes('googleusercontent.com')) {
                // Try thumbnail format
                nextUrl = `https://drive.google.com/thumbnail?id=${achievement.imageId}&sz=w800`;
              } else if (currentUrl.includes('thumbnail')) {
                // Try view format  
                nextUrl = `https://drive.google.com/uc?export=view&id=${achievement.imageId}`;
              } else if (currentUrl.includes('uc?export=view')) {
                // Try direct download format as last resort
                nextUrl = `https://drive.google.com/uc?export=download&id=${achievement.imageId}`;
              } else {
                // Mark as complete and show placeholder
                target.dataset.fallbackComplete = 'true';
              }
              
              if (nextUrl && nextUrl !== currentUrl) {
                console.log(`Trying next URL format for ${achievement.title}: ${nextUrl}`);
                target.src = nextUrl;
                return;
              }
            }
            
            // Show placeholder if all attempts failed
            target.dataset.fallbackComplete = 'true';
            console.log(`All URL formats failed for ${achievement.title}, showing placeholder`);
            target.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAwIiBoZWlnaHQ9IjMwMCIgdmlld0JveD0iMCAwIDQwMCAzMDAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxyZWN0IHdpZHRoPSI0MDAiIGhlaWdodD0iMzAwIiBmaWxsPSIjRjNGNEY2Ii8+CjxwYXRoIGQ9Ik0xNzUgMTI1SDIyNVYxNzVIMTc1VjEyNVoiIGZpbGw9IiM5Q0EzQUYiLz4KPC9zdmc+';
            target.alt = 'Image unavailable';
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
      </div>
    )}

    {/* Text content section */}
    <div className={`w-full ${achievement.imageUrl ? 'lg:w-1/2 p-8 lg:p-12' : 'max-w-3xl py-4'}`}>
      <h3 className="text-3xl lg:text-4xl font-bold text-admin-primary mb-6 leading-tight">
        {achievement.title}
      </h3>
      <p className="text-lg text-foreground/80 mb-8 leading-relaxed">{achievement.text}</p>

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-3 justify-center lg:justify-start">
        <Button
          variant="destructive"
          size="sm"
          onClick={() => handleDelete(index)}
          className="shadow-md"
        >
          <Trash2 className="w-4 h-4" />
          Delete
        </Button>

      </div>
    </div>
  </div>
))}

        </div>

        {/* Add New Achievement Section */}
        <div className="mt-20 text-center">
          <Card className="bg-gradient-to-br from-admin-primary/5 to-admin-success/5 border-admin-primary/20">
            <CardContent className="p-12">
              <div className="max-w-2xl mx-auto">
                <h3 className="text-3xl font-bold text-foreground mb-4">Add New Achievement</h3>
                <p className="text-lg text-muted-foreground mb-8">
                  Share another milestone in your company's journey to success
                </p>
                <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
                  <DialogTrigger asChild>
                    <Button 
                      variant="admin" 
                      size="lg"
                      onClick={() => {
                        setNewAchievement({ title: '', text: '', imageUrl: '', file: null });
                        setAddDialogOpen(true);
                      }}
                      className="shadow-lg"
                    >
                      <Plus className="w-5 h-5" />
                      Add New Achievement
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                    <DialogTitle>Add New Achievement</DialogTitle>
                    <DialogDescription>Enter a title, description, and optionally choose an image.</DialogDescription>
                    </DialogHeader>

                    <div className="space-y-6">
                      <div>
                        <label className="block text-sm font-medium mb-2">Achievement Title</label>
                        <Input
                          placeholder="Enter achievement title..."
                          value={newAchievement.title}
                          onChange={(e) => setNewAchievement({ ...newAchievement, title: e.target.value })}
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-2">Achievement Description</label>
                        <Textarea
                          placeholder="Describe this achievement in detail..."
                          value={newAchievement.text}
                          onChange={(e) => setNewAchievement({ ...newAchievement, text: e.target.value })}
                          className="min-h-[150px]"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-2">Achievement Image</label>
                        <Input
                          type="file"
                          accept=".png,.jpg,.jpeg,.webp,.gif,image/png,image/jpeg,image/jpg,image/webp,image/gif"
                          onChange={(e) => handleImageUpload(e, false)}
                        />
                        {newAchievement.imageUrl && (
                          <div className="mt-4">
                            <img 
                              src={newAchievement.imageUrl} 
                              alt="Preview" 
                              className="w-full h-48 object-cover rounded-lg"
                              onError={(e) => {
                                console.error('Error loading preview image:', newAchievement.imageUrl);
                                const target = e.target as HTMLImageElement;
                                target.style.display = 'none';
                              }}
                            />
                          </div>
                        )}
                      </div>
                      <div className="flex gap-3 pt-4">
                        <Button 
                          onClick={handleAddAchievement}
                          variant="admin"
                          className="flex-1"
                          disabled={!newAchievement.title || !newAchievement.text}
                        >
                          Add Achievement
                        </Button>
                        <Button 
                          onClick={() => setAddDialogOpen(false)}
                          variant="outline"
                          className="flex-1"
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
      </>
      )}
    </div>
    </div>
    
  );
};

export default AdminCompanyAchievements;