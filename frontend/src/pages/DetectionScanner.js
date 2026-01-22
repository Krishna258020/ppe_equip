import React, { useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { WebcamCapture } from '@/components/common/WebcamCapture';
import { detectionsAPI } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Upload, Camera, CheckCircle2, XCircle } from 'lucide-react';
import { getPPEColor } from '@/lib/utils';
import { toast } from 'sonner';
import { motion } from 'framer-motion';

export default function DetectionScanner() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [capturedImage, setCapturedImage] = useState(null);
  const [showWebcam, setShowWebcam] = useState(false);

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      await runDetection(event.target.result);
    };
    reader.readAsDataURL(file);
  };

  const handleWebcamCapture = async (imageSrc) => {
    setCapturedImage(imageSrc);
    setShowWebcam(false);
    await runDetection(imageSrc);
  };

  const runDetection = async (imageBase64) => {
    setLoading(true);
    setResult(null);

    try {
      const response = await detectionsAPI.create(imageBase64, user?.id);
      setResult(response.data);
      setCapturedImage(imageBase64);
      toast.success('Detection complete!');
    } catch (err) {
      toast.error('Detection failed');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const resetScanner = () => {
    setResult(null);
    setCapturedImage(null);
    setShowWebcam(false);
  };

  return (
    <DashboardLayout>
      <div className="max-w-6xl mx-auto space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="font-['Outfit'] text-2xl">PPE Detection Scanner</CardTitle>
            <p className="text-muted-foreground">Upload an image or use live camera to detect PPE equipment</p>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="upload" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="upload" data-testid="upload-tab">
                  <Upload className="mr-2 h-4 w-4" />
                  Upload Image
                </TabsTrigger>
                <TabsTrigger value="camera" data-testid="camera-tab">
                  <Camera className="mr-2 h-4 w-4" />
                  Live Camera
                </TabsTrigger>
              </TabsList>

              {/* Upload Tab */}
              <TabsContent value="upload" className="space-y-6">
                <div className="border-2 border-dashed border-border rounded-lg p-12 text-center hover:border-primary transition-colors">
                  <Upload className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <h3 className="font-semibold mb-2">Upload an image</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Drag and drop or click to select
                  </p>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                    id="file-upload"
                    data-testid="file-upload-input"
                  />
                  <label htmlFor="file-upload">
                    <Button asChild data-testid="upload-btn">
                      <span>Select Image</span>
                    </Button>
                  </label>
                </div>
              </TabsContent>

              {/* Camera Tab */}
              <TabsContent value="camera" className="space-y-6">
                {!showWebcam ? (
                  <div className="border-2 border-dashed border-border rounded-lg p-12 text-center">
                    <Camera className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                    <h3 className="font-semibold mb-2">Use Live Camera</h3>
                    <p className="text-sm text-muted-foreground mb-4">
                      Capture an image using your device camera
                    </p>
                    <Button onClick={() => setShowWebcam(true)} data-testid="start-camera-btn">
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
                      data-testid="stop-camera-btn"
                    >
                      Cancel
                    </Button>
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* Loading State */}
        {loading && (
          <Card>
            <CardContent className="py-12">
              <div className="text-center">
                <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent mb-4"></div>
                <p className="text-muted-foreground">Analyzing image...</p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Results */}
        {result && capturedImage && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid grid-cols-1 lg:grid-cols-2 gap-6"
          >
            {/* Image Preview */}
            <Card data-testid="detection-result-image">
              <CardHeader>
                <CardTitle className="font-['Outfit']">Captured Image</CardTitle>
              </CardHeader>
              <CardContent>
                <img
                  src={capturedImage}
                  alt="Captured"
                  className="w-full rounded-lg border border-border"
                />
              </CardContent>
            </Card>

            {/* Detection Results */}
            <Card data-testid="detection-result-details">
              <CardHeader>
                <CardTitle className="font-['Outfit']">Detection Results</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Summary */}
                <div className="p-4 bg-accent rounded-lg">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-semibold">PPE Completeness</span>
                    <span className="text-2xl font-['Outfit'] font-bold text-primary">
                      {Math.round(result.ppe_completeness * 100)}%
                    </span>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary transition-all"
                      style={{ width: `${result.ppe_completeness * 100}%` }}
                    />
                  </div>
                  <p className="text-sm text-muted-foreground mt-2">{result.summary}</p>
                </div>

                {/* Mask Status */}
                <div className={`p-4 rounded-lg border-2 ${
                  result.has_mask 
                    ? 'bg-green-50 border-green-200 dark:bg-green-950 dark:border-green-800' 
                    : 'bg-red-50 border-red-200 dark:bg-red-950 dark:border-red-800'
                }`}>
                  <div className="flex items-center gap-3">
                    {result.has_mask ? (
                      <>
                        <CheckCircle2 className="h-6 w-6 text-green-600" />
                        <div>
                          <p className="font-semibold text-green-900 dark:text-green-100">Mask Detected</p>
                          <p className="text-sm text-green-700 dark:text-green-300">Proper PPE compliance</p>
                        </div>
                      </>
                    ) : (
                      <>
                        <XCircle className="h-6 w-6 text-red-600" />
                        <div>
                          <p className="font-semibold text-red-900 dark:text-red-100">No Mask Detected</p>
                          <p className="text-sm text-red-700 dark:text-red-300">PPE requirement not met</p>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Detected Items */}
                <div>
                  <h4 className="font-semibold mb-3">Detected PPE Items</h4>
                  <div className="space-y-2">
                    {result.detections.map((item, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between p-3 border border-border rounded-lg"
                      >
                        <div className="flex items-center gap-3">
                          <span className={`px-3 py-1 rounded-full text-xs font-medium ${getPPEColor(item.class)}`}>
                            {item.class.replace('_', ' ').toUpperCase()}
                          </span>
                        </div>
                        <span className="text-sm font-medium">
                          {Math.round(item.confidence * 100)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <Button onClick={resetScanner} variant="outline" className="w-full" data-testid="scan-again-btn">
                  Scan Again
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </div>
    </DashboardLayout>
  );
}
