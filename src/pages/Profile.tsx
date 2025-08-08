import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Home, Upload, User } from 'lucide-react';
import RequireLogin from '@/components/ui/RequireLogin';
import NotAuthorized from './NotAuthorized';

interface ProfileData {
  EMP_ID: string;
  EMP_NAME: string;
  EMP_LAST_NAME: string;
  POSITION: string;
  DEPT: string;
  EMAIL: string;
  PHONE: string;
  JOINED: string;
  ROLE: string;
  STATE: string;
  GENDER: string;
  DOB: string;
  PEMAIL: string;
  ADDRESS: string;
  RP_MAN: string;
  IMAGE_URL?: string;
}



const CardSection = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="bg-white rounded-2xl shadow-sm border mb-6">
    <div className="bg-green-100 px-6 py-3 rounded-t-2xl border-b border-green-200">
      <h3 className="text-lg font-semibold text-green-800">{title}</h3>
    </div>
    <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
      {children}
    </div>
  </div>
);

const Field = ({ label, value }: { label: string; value: string | number }) => (
  <div className="rounded-xl border p-4 bg-gray-50">
    <p className="text-sm text-gray-500">{label}</p>
    <p className="text-base font-medium text-gray-800">{value || '-'}</p>
  </div>
);

const scriptUrl ='https://script.google.com/macros/s/AKfycbwZSUY9DQHNIdcj58CwToFefzyONu5N3ZT96Ugv9NLEfw1rQlA-Z0gbNt2qy8SrTSnS/exec';

const Profile = () => {
  if (!localStorage.getItem('userEmail')) {
    return <RequireLogin />;
  }
  const userRole = localStorage.getItem('userRole');
  if (userRole !== 'employee') {
    return <NotAuthorized />;
  }
  const navigate = useNavigate();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  useEffect(() => {
    const empId = localStorage.getItem('userId');
    const userRole = localStorage.getItem('userRole');
    const role = userRole === 'admin' ? 'Admin' : 'Employees';
    fetch(`${scriptUrl}?EMP_ID=${empId}&role=${role}`)
      .then(res => res.json())
      .then(data => {
        if (data.EMP_ID) {
          setProfile(data);
          if (data.IMAGE_URL) {
            setImageUrl(`${scriptUrl}?fileId=${data.IMAGE_URL}`);
          }
        } else {
          alert('Profile not found.');
        }
      })
      .catch(err => {
        console.error('Fetch error:', err);
      });
  }, []);

    useEffect(() => {
      if (imageUrl && imageUrl.startsWith(scriptUrl)) {
        fetch(imageUrl, { method: 'GET' })
          .then(res => res.text())
          .then(dataUri => setImageUrl(dataUri))
          .catch(err => console.error('Failed to load image:', err));
      }
    }, [imageUrl]);
    const handlePasswordChange = async () => {
    if (!profile || !newPassword) return;

    setIsUpdatingPassword(true);
    const payload = {
      EMP_ID: profile.EMP_ID,
      newPassword,
      action: "changePassword"
    };

    try {
      const res = await fetch(scriptUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
      });

      const result = await res.json();
      if (result.status === "success") {
        alert("Password updated successfully");
        setNewPassword('');
      } else {
        alert(result.message || "Failed to update password");
      }
    } catch (error) {
      console.error("Password update error:", error);
      alert("An error occurred while updating password");
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const [selectedFile, setSelectedFile] = useState<File | null>(null);

const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
  const file = e.target.files?.[0];
  if (file) {
    setSelectedFile(file);
    handleProfileUpload(file); // Call the uploader with the file
  }
};

  const handleProfileUpload = async (file: File) => {
  try {
    setIsUploading(true);

    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64Data = (reader.result as string).split(',')[1];

      const payload = {
        action: "uploadProfileImage",
        EMP_ID: localStorage.getItem("userId"),
        imageData: base64Data,
        fileName: file.name,
        mimeType: file.type,
        role: localStorage.getItem("userRole") === "admin" ? "Admin" : "Employees",
      };

      const response = await fetch(scriptUrl, {
        method: "POST",
        headers: {
          "Content-Type": "text/plain;charset=utf-8", // ✅ for Apps Script
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      console.log(data);

      if (data.status === "success") {
        alert("Profile image uploaded successfully!");
        // Refetch the image
        setImageUrl(`${scriptUrl}?fileId=${data.fileId}`);
      } else {
        alert("Upload failed: " + data.message);
      }
    };

    reader.readAsDataURL(file);
  } catch (error) {
    console.error("Upload error:", error);
    alert("An error occurred while uploading the image.");
  } finally {
    setIsUploading(false);
  }
};



  if (!profile) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-white space-y-4">
        <div className="w-12 h-12 border-4 border-green-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-gray-600 text-sm">Loading profile...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col md:flex-row">
      <header className="bg-white shadow-sm border-b px-6 py-4 fixed top-0 w-full z-10 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <img src="/logos.png" alt="Logo" className="h-10 object-contain" />
          <div>
            <p className="text-lg font-bold text-green-800">EPICAL LAYOUTS PVT LTD</p>
            <p className="text-base text-gray-600">Profile</p>
          </div>
        </div>
        <div className="flex items-center space-x-6">
          <span className="text-lg font-bold text-green-800">EMPWR</span>
          <button onClick={() => navigate('/notifications')} className="text-green-800 hover:text-green-900">
            <Bell className="h-5 w-5" />
          </button>
          <button onClick={() => navigate('/dashboard')} className="text-green-800 hover:bg-green-100 p-2 rounded-full">
            <Home className="h-5 w-5" />
          </button>
        </div>
      </header>

      <aside className="w-full md:w-1/4 bg-white p-4 border-r pt-24">
        <div className="text-center">
          <div className="w-32 h-32 mx-auto mb-4 rounded-full bg-green-100 overflow-hidden relative">
            {isUploading ? (
              <div className="w-full h-full flex flex-col items-center justify-center bg-green-50">
                <div className="w-8 h-8 border-2 border-green-500 border-t-transparent rounded-full animate-spin mb-2"></div>
                <p className="text-xs text-green-700">Uploading...</p>
              </div>
            ) : imageUrl ? (
              <img src={imageUrl} alt="Loading.." className="w-full h-full object-cover rounded-full" />
            ) : (
              <User className="text-green-600 mx-auto mt-8" size={64} />
            )}
          </div>
          <h2 className="text-xl font-semibold">{profile.EMP_NAME} {profile.EMP_LAST_NAME}</h2>
          <p className="text-sm text-gray-500">{profile.POSITION}</p>

          <label className="mt-6 text-green-600 hover:underline text-sm flex items-center justify-center gap-1 cursor-pointer">
            <Upload size={14} /> Upload New Photo
            <input 
              type="file" 
              accept="image/*" 
              onChange={handleImageUpload} 
              className="hidden" 
              disabled={isUploading}
            />
          </label>
        </div>
        <div className="mt-6">
          <input
            type="password"
            placeholder="New Password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="border rounded px-3 py-2 w-full text-sm mb-2"
            disabled={isUpdatingPassword}
          />
          <button
            onClick={handlePasswordChange}
            className="w-full bg-green-600 text-white text-sm py-2 rounded hover:bg-green-700"
            disabled={isUpdatingPassword || !newPassword}
          >
            {isUpdatingPassword ? 'Updating...' : 'Update Password'}
          </button>
        </div>

      </aside>

      <main className="w-full md:w-3/4 p-6 pt-28 overflow-y-auto">
        <CardSection title="Basic Information">
          <Field label="Full Name" value={`${profile.EMP_NAME} ${profile.EMP_LAST_NAME}`} />
          <Field label="Employee ID" value={profile.EMP_ID} />
          <Field label="Gender" value={profile.GENDER} />
          <Field label="Date of Birth" value={profile.DOB} />
          <Field label="Mobile Number" value={profile.PHONE} />
          <Field label="Email Address" value={profile.EMAIL} />
          <Field label="Personal Email" value={profile.PEMAIL} />
          <Field label="Communication Address" value={profile.ADDRESS} />
        </CardSection>

        <CardSection title="Joining Details">
          <Field label="Date of Joining" value={profile.JOINED} />
          <Field label="Employment Type" value={profile.ROLE} />
          <Field label="Department" value={profile.DEPT} />
          <Field label="Designation" value={profile.POSITION} />
          <Field label="Reporting Manager" value={profile.RP_MAN} />
          <Field label="State" value={profile.STATE} />
        </CardSection>
      </main>
    </div>
  );
};

export default Profile;