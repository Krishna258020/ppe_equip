import React, { useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { KPICard } from '@/components/common/KPICard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { dashboardAPI } from '@/lib/api';
import { Users, UserCheck, Activity, Shield } from 'lucide-react';
import { PieChart, Pie, Cell, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { formatDateTime } from '@/lib/utils';
import { toast } from 'sonner';

const COLORS = ['#0D9488', '#14B8A6', '#2DD4BF', '#5EEAD4', '#99F6E4'];

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const response = await dashboardAPI.getStats();
      setStats(response.data);
    } catch (err) {
      toast.error('Failed to load dashboard stats');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {[...Array(4)].map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader className="h-20 bg-muted" />
              <CardContent className="h-16 bg-muted/50" />
            </Card>
          ))}
        </div>
      </DashboardLayout>
    );
  }

  const ppeData = stats?.ppe_distribution
    ? Object.entries(stats.ppe_distribution).map(([name, value]) => ({
        name: name.replace('_', ' '),
        value
      }))
    : [];

  return (
    <DashboardLayout>
      <div className="space-y-8">
        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <KPICard
            title="Total Users"
            value={stats?.total_users || 0}
            icon={Users}
            testId="kpi-total-users"
          />
          <KPICard
            title="Total Doctors"
            value={stats?.total_doctors || 0}
            icon={UserCheck}
            testId="kpi-total-doctors"
          />
          <KPICard
            title="Face Profiles"
            value={stats?.total_face_profiles || 0}
            icon={Shield}
            testId="kpi-face-profiles"
          />
          <KPICard
            title="Total Detections"
            value={stats?.total_detections || 0}
            icon={Activity}
            testId="kpi-total-detections"
          />
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* PPE Distribution */}
          <Card data-testid="ppe-distribution-chart">
            <CardHeader>
              <CardTitle className="font-['Outfit']">PPE Distribution</CardTitle>
            </CardHeader>
            <CardContent>
              {ppeData.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={ppeData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={(entry) => entry.name}
                      outerRadius={100}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {ppeData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                  No detection data yet
                </div>
              )}
            </CardContent>
          </Card>

          {/* Detections Timeline */}
          <Card data-testid="detections-timeline-chart">
            <CardHeader>
              <CardTitle className="font-['Outfit']">Detections Over Time</CardTitle>
            </CardHeader>
            <CardContent>
              {stats?.detections_timeline && stats.detections_timeline.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={stats.detections_timeline}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" />
                    <YAxis stroke="hsl(var(--muted-foreground))" />
                    <Tooltip 
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        border: '1px solid hsl(var(--border))',
                        borderRadius: '8px'
                      }}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="count" 
                      stroke="hsl(var(--primary))" 
                      strokeWidth={2}
                      dot={{ fill: 'hsl(var(--primary))' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                  No timeline data yet
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Recent Activity */}
        <Card data-testid="recent-activity">
          <CardHeader>
            <CardTitle className="font-['Outfit']">Recent Detections</CardTitle>
          </CardHeader>
          <CardContent>
            {stats?.recent_detections && stats.recent_detections.length > 0 ? (
              <div className="space-y-4">
                {stats.recent_detections.map((detection, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between p-4 border border-border rounded-lg hover:bg-accent transition-colors"
                  >
                    <div>
                      <p className="font-medium">{detection.user_name}</p>
                      <p className="text-sm text-muted-foreground">
                        {detection.detections?.length || 0} items detected • 
                        PPE: {Math.round((detection.ppe_completeness || 0) * 100)}%
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-muted-foreground">
                        {formatDateTime(detection.timestamp)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-muted-foreground">
                No recent detections
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
