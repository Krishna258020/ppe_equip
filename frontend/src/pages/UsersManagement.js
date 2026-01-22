import React, { useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { WebcamCapture } from '@/components/common/WebcamCapture';
import { usersAPI } from '@/lib/api';
import { Search, UserPlus, Shield, Upload, Camera } from 'lucide-react';
import { formatDate, getRoleColor } from '@/lib/utils';
import { toast } from 'sonner';
import { motion } from 'framer-motion';

export default function UsersManagement() {
  const [users, setUsers] = useState([]);
  const [filteredUsers, setFilteredUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);
  const [enrollDialogOpen, setEnrollDialogOpen] = useState(false);
  const [faceImages, setFaceImages] = useState([]);
  const [showWebcam, setShowWebcam] = useState(false);

  useEffect(() => {
    fetchUsers();
  }, []);

  useEffect(() => {
    if (searchTerm) {
      const filtered = users.filter(user =>
        user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
        user.role.toLowerCase().includes(searchTerm.toLowerCase())
      );
      setFilteredUsers(filtered);
    } else {
      setFilteredUsers(users);
    }
  }, [searchTerm, users]);

  const fetchUsers = async () => {
    try {
      const response = await usersAPI.getAll();
      setUsers(response.data);
      setFilteredUsers(response.data);
    } catch (err) {
      toast.error('Failed to load users');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files);
    files.forEach(file => {
      const reader = new FileReader();
      reader.onload = (event) => {
        setFaceImages(prev => [...prev, event.target.result]);
      };
      reader.readAsDataURL(file);
    });
  };

  const handleWebcamCapture = (imageSrc) => {
    setFaceImages(prev => [...prev, imageSrc]);
    setShowWebcam(false);
  };

  const handleEnrollFace = async () => {
    if (faceImages.length === 0) {
      toast.error('Please capture or upload at least one face image');
      return;
    }

    try {
      await usersAPI.enrollFace(selectedUser.id, faceImages);
      toast.success('Face enrolled successfully!');
      setEnrollDialogOpen(false);
      setFaceImages([]);
      setSelectedUser(null);
      fetchUsers();
    } catch (err) {
      toast.error('Failed to enroll face');
      console.error(err);
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="space-y-6">
          <Card className="animate-pulse">
            <CardHeader className="h-20 bg-muted" />
            <CardContent className="h-96 bg-muted/50" />
          </Card>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="font-['Outfit'] text-2xl">Users Management</CardTitle>
              <Button data-testid="add-user-btn">
                <UserPlus className="mr-2 h-4 w-4" />
                Add User
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {/* Search */}
            <div className="relative mb-6">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search users by name, email, or role..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
                data-testid="search-users-input"
              />
            </div>

            {/* Users Table */}
            <div className="rounded-lg border border-border overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full" data-testid="users-table">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="px-4 py-3 text-left text-sm font-semibold">Name</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold">Email</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold">Role</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold">Face Status</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold">Detections</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold">Created</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="px-4 py-8 text-center text-muted-foreground">
                          No users found
                        </td>
                      </tr>
                    ) : (
                      filteredUsers.map((user) => (
                        <motion.tr
                          key={user.id}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className="hover:bg-accent transition-colors"
                          data-testid={`user-row-${user.id}`}
                        >
                          <td className="px-4 py-3 font-medium">{user.name}</td>
                          <td className="px-4 py-3 text-sm text-muted-foreground">{user.email}</td>
                          <td className="px-4 py-3">
                            <Badge className={getRoleColor(user.role)}>
                              {user.role}
                            </Badge>
                          </td>
                          <td className="px-4 py-3">
                            {user.face_enrolled ? (
                              <Badge className="bg-green-100 text-green-700">Enrolled</Badge>
                            ) : (
                              <Badge variant="outline">Not Enrolled</Badge>
                            )}
                          </td>
                          <td className="px-4 py-3 text-sm">{user.total_detections || 0}</td>
                          <td className="px-4 py-3 text-sm text-muted-foreground">
                            {formatDate(user.created_at)}
                          </td>
                          <td className="px-4 py-3">
                            <Dialog open={enrollDialogOpen && selectedUser?.id === user.id}>
                              <DialogTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setSelectedUser(user);
                                    setEnrollDialogOpen(true);
                                    setFaceImages([]);
                                  }}
                                  data-testid={`enroll-face-btn-${user.id}`}
                                >
                                  <Shield className="h-4 w-4" />
                                </Button>
                              </DialogTrigger>
                              <DialogContent className="max-w-2xl">
                                <DialogHeader>
                                  <DialogTitle>Enroll Face for {user.name}</DialogTitle>
                                </DialogHeader>
                                <Tabs defaultValue="upload" className="w-full">
                                  <TabsList className="grid w-full grid-cols-2">
                                    <TabsTrigger value="upload" data-testid="upload-face-tab">
                                      <Upload className="mr-2 h-4 w-4" />
                                      Upload
                                    </TabsTrigger>
                                    <TabsTrigger value="camera" data-testid="camera-face-tab">
                                      <Camera className="mr-2 h-4 w-4" />
                                      Camera
                                    </TabsTrigger>
                                  </TabsList>

                                  <TabsContent value="upload" className="space-y-4">
                                    <div className="border-2 border-dashed border-border rounded-lg p-8 text-center">
                                      <Upload className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                                      <p className="text-sm text-muted-foreground mb-4">
                                        Upload multiple face images for better recognition
                                      </p>
                                      <input
                                        type="file"
                                        accept="image/*"
                                        multiple
                                        onChange={handleFileUpload}
                                        className="hidden"
                                        id="face-upload"
                                        data-testid="face-upload-input"
                                      />
                                      <label htmlFor="face-upload">
                                        <Button asChild>
                                          <span>Select Images</span>
                                        </Button>
                                      </label>
                                    </div>
                                  </TabsContent>

                                  <TabsContent value="camera" className="space-y-4">
                                    {!showWebcam ? (
                                      <div className="border-2 border-dashed border-border rounded-lg p-8 text-center">
                                        <Camera className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                                        <p className="text-sm text-muted-foreground mb-4">
                                          Capture face images using camera
                                        </p>
                                        <Button onClick={() => setShowWebcam(true)} data-testid="start-face-capture-btn">
                                          <Camera className="mr-2 h-4 w-4" />
                                          Start Camera
                                        </Button>
                                      </div>
                                    ) : (
                                      <div className="space-y-4">
                                        <WebcamCapture
                                          onCapture={handleWebcamCapture}
                                          className="aspect-video"
                                        />
                                        <Button
                                          variant="outline"
                                          onClick={() => setShowWebcam(false)}
                                          className="w-full"
                                        >
                                          Cancel
                                        </Button>
                                      </div>
                                    )}
                                  </TabsContent>
                                </Tabs>

                                {/* Preview Images */}
                                {faceImages.length > 0 && (
                                  <div className="space-y-2">
                                    <p className="text-sm font-medium">Captured Images ({faceImages.length})</p>
                                    <div className="grid grid-cols-4 gap-2">
                                      {faceImages.map((img, i) => (
                                        <img
                                          key={i}
                                          src={img}
                                          alt={`Face ${i + 1}`}
                                          className="w-full aspect-square object-cover rounded-lg border border-border"
                                        />
                                      ))}
                                    </div>
                                  </div>
                                )}

                                <div className="flex gap-2">
                                  <Button
                                    onClick={handleEnrollFace}
                                    disabled={faceImages.length === 0}
                                    className="flex-1"
                                    data-testid="confirm-enroll-btn"
                                  >
                                    Enroll Face
                                  </Button>
                                  <Button
                                    variant="outline"
                                    onClick={() => {
                                      setEnrollDialogOpen(false);
                                      setFaceImages([]);
                                      setSelectedUser(null);
                                    }}
                                    data-testid="cancel-enroll-btn"
                                  >
                                    Cancel
                                  </Button>
                                </div>
                              </DialogContent>
                            </Dialog>
                          </td>
                        </motion.tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
