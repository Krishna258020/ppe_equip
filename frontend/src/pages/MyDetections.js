import React, { useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { detectionsAPI } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Search, CheckCircle2, XCircle } from 'lucide-react';
import { formatDateTime, getPPEColor } from '@/lib/utils';
import { toast } from 'sonner';

export default function MyDetections() {
  const { user } = useAuth();
  const [detections, setDetections] = useState([]);
  const [filteredDetections, setFilteredDetections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchDetections();
  }, [user]);

  useEffect(() => {
    if (searchTerm) {
      const filtered = detections.filter(detection => {
        const searchLower = searchTerm.toLowerCase();
        return (
          detection.detections.some(d => d.class.toLowerCase().includes(searchLower)) ||
          formatDateTime(detection.timestamp).toLowerCase().includes(searchLower)
        );
      });
      setFilteredDetections(filtered);
    } else {
      setFilteredDetections(detections);
    }
  }, [searchTerm, detections]);

  const fetchDetections = async () => {
    try {
      const response = await detectionsAPI.getAll(user?.id);
      setDetections(response.data);
      setFilteredDetections(response.data);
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
        <Card className="animate-pulse">
          <CardHeader className="h-20 bg-muted" />
          <CardContent className="h-96 bg-muted/50" />
        </Card>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="font-['Outfit'] text-2xl">My Detection History</CardTitle>
            <p className="text-muted-foreground">View all your PPE detection scans</p>
          </CardHeader>
          <CardContent>
            {/* Search */}
            <div className="relative mb-6">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by PPE item or date..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
                data-testid="search-detections-input"
              />
            </div>

            {/* Detections List */}
            {filteredDetections.length === 0 ? (
              <div className="py-12 text-center text-muted-foreground">
                No detections found
              </div>
            ) : (
              <div className="space-y-4" data-testid="detections-list">
                {filteredDetections.map((detection) => (
                  <Card key={detection.id} className="hover:shadow-md transition-shadow" data-testid={`detection-${detection.id}`}>
                    <CardContent className="p-6">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {/* Image */}
                        <div className="space-y-2">
                          <img
                            src={detection.image}
                            alt="Detection"
                            className="w-full aspect-video object-cover rounded-lg border border-border"
                          />
                          <p className="text-xs text-muted-foreground text-center">
                            {formatDateTime(detection.timestamp)}
                          </p>
                        </div>

                        {/* Results */}
                        <div className="md:col-span-2 space-y-4">
                          {/* PPE Completeness */}
                          <div className="flex items-center justify-between">
                            <span className="font-semibold">PPE Completeness</span>
                            <div className="flex items-center gap-2">
                              <span className="text-2xl font-['Outfit'] font-bold text-primary">
                                {Math.round(detection.ppe_completeness * 100)}%
                              </span>
                              {detection.ppe_completeness >= 0.6 ? (
                                <CheckCircle2 className="h-6 w-6 text-green-600" />
                              ) : (
                                <XCircle className="h-6 w-6 text-red-600" />
                              )}
                            </div>
                          </div>

                          {/* Progress Bar */}
                          <div className="h-2 bg-muted rounded-full overflow-hidden">
                            <div
                              className="h-full bg-primary transition-all"
                              style={{ width: `${detection.ppe_completeness * 100}%` }}
                            />
                          </div>

                          {/* Detected Items */}
                          <div>
                            <p className="text-sm font-semibold mb-2">Detected Items:</p>
                            <div className="flex flex-wrap gap-2">
                              {detection.detections.map((item, i) => (
                                <Badge key={i} className={getPPEColor(item.class)}>
                                  {item.class.replace('_', ' ')} - {Math.round(item.confidence * 100)}%
                                </Badge>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
