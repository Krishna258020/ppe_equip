import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { KPICard } from '@/components/common/KPICard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { detectionsAPI } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Activity, Shield, Camera, CheckCircle2, XCircle } from 'lucide-react';
import { getInitials } from '@/lib/utils';
import { toast } from 'sonner';
import { motion } from 'framer-motion';

export default function UserDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [detections, setDetections] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDetections();
  }, [user]);

  const fetchDetections = async () => {
    try {
      const response = await detectionsAPI.getAll(user?.id);
      setDetections(response.data);
    } catch (err) {
      toast.error('Failed to load detections');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="space-y-6 animate-pulse">
          <Card className="h-48 bg-muted" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="h-32 bg-muted" />
            <Card className="h-32 bg-muted" />
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-8">
        {/* Welcome Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <Card className="bg-gradient-to-r from-primary to-primary/80 text-primary-foreground border-0" data-testid="welcome-card">
            <CardContent className="p-8">
              <div className="flex items-center gap-6">
                <Avatar className="h-20 w-20 border-4 border-primary-foreground/20">
                  <AvatarFallback className="text-2xl bg-primary-foreground text-primary">
                    {getInitials(user?.name)}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <h2 className="text-3xl font-['Outfit'] font-bold mb-2">Welcome, {user?.name}!</h2>
                  <p className="text-primary-foreground/80 capitalize">
                    {user?.role} • {user?.face_enrolled ? 'Face Enrolled ✓' : 'Face Not Enrolled'}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <KPICard
            title="My Detections"
            value={detections.length}
            icon={Activity}
            testId="my-detections-kpi"
          />
          <KPICard
            title="Face Status"
            value={user?.face_enrolled ? 'Enrolled' : 'Not Enrolled'}
            icon={Shield}
            testId="face-status-kpi"
          />
        </div>

        {/* Quick Action Tiles */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="hover:shadow-lg transition-all cursor-pointer" onClick={() => navigate('/scanner')} data-testid="scanner-quick-action">
            <CardContent className="p-8">
              <div className="flex items-center gap-4">
                <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
                  <Camera className="h-8 w-8 text-primary" />
                </div>
                <div>
                  <h3 className="font-['Outfit'] text-xl font-semibold mb-1">Test PPE Detection</h3>
                  <p className="text-sm text-muted-foreground">Scan with webcam or upload image</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="hover:shadow-lg transition-all cursor-pointer" onClick={() => navigate('/my-detections')} data-testid="detections-quick-action">
            <CardContent className="p-8">
              <div className="flex items-center gap-4">
                <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
                  <Activity className="h-8 w-8 text-primary" />
                </div>
                <div>
                  <h3 className="font-['Outfit'] text-xl font-semibold mb-1">View My Detections</h3>
                  <p className="text-sm text-muted-foreground">See all your detection history</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Recent Detections */}
        <Card data-testid="recent-detections">
          <CardHeader>
            <CardTitle className="font-['Outfit']">Recent Detections</CardTitle>
          </CardHeader>
          <CardContent>
            {detections.length === 0 ? (
              <div className="py-12 text-center text-muted-foreground">
                <Activity className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No detections yet</p>
                <Button className="mt-4" onClick={() => navigate('/scanner')} data-testid="start-first-scan-btn">
                  Start Your First Scan
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {detections.slice(0, 5).map((detection) => (
                  <div
                    key={detection.id}
                    className="flex items-center justify-between p-4 border border-border rounded-lg hover:bg-accent transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      <div className={`h-12 w-12 rounded-full flex items-center justify-center ${
                        detection.ppe_completeness >= 0.6 
                          ? 'bg-green-100 text-green-700' 
                          : 'bg-red-100 text-red-700'
                      }`}>
                        {detection.ppe_completeness >= 0.6 ? (
                          <CheckCircle2 className="h-6 w-6" />
                        ) : (
                          <XCircle className="h-6 w-6" />
                        )}
                      </div>
                      <div>
                        <p className="font-medium">
                          {detection.detections?.length || 0} items detected
                        </p>
                        <p className="text-sm text-muted-foreground">
                          PPE: {Math.round((detection.ppe_completeness || 0) * 100)}%
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-muted-foreground">
                        {new Date(detection.timestamp).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
