"use client"

import React, { useState, useRef, useEffect } from 'react';
import { Camera, Search, X, Loader2, Package, Users, CheckCircle } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addScanHistory } from "@/lib/scan-history";
import type { BrowserMultiFormatReader } from "@zxing/library";

interface ProductData {
  id: string;
  name: string;
  price: string;
  image: string;
  barcode: string;
  brand?: string;
  category?: string;
  description?: string;
  /** "database" means the lookup service returned it. "mock" means demo data. */
  source?: 'database' | 'mock';
}

const SocialProofScanner = () => {
  const [scanResult, setScanResult] = useState('');
  const [manualBarcode, setManualBarcode] = useState('');
  const [productData, setProductData] = useState<ProductData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [scannerActive, setScannerActive] = useState(false);                 // Scanner activation status
  const [error, setError] = useState('');
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);  //Camera-permission status

  const videoRef = useRef<HTMLVideoElement>(null);      //reference to video element for camera feed
  const streamRef = useRef<MediaStream | null>(null);   //reference to media stream for camera feed
  const codeReaderRef = useRef<BrowserMultiFormatReader | null>(null);  //reference to barcode scanner
  const resultRef = useRef<HTMLDivElement>(null);         //reference to result card for scrolling

  // Initialize camera
  const initializeCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "environment",
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        setHasPermission(true);
      }
    } catch (error) {
      console.error("Camera error:", error);
      setHasPermission(false);
      setError("Camera access denied. Please allow camera permissions and try again.");
    }
  };

  // Stop camera
  const stopCamera = () => {
    if (streamRef.current) {
      const tracks = streamRef.current.getTracks();
      tracks.forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setHasPermission(null);
  };

  // Initialize barcode scanner
  const initializeBarcodeScanner = async () => {
    if (!videoRef.current) return;

    try {
      const { BrowserMultiFormatReader } = await import("@zxing/library");
      const codeReader = new BrowserMultiFormatReader();
      codeReaderRef.current = codeReader;

      // Start continuous scanning
      codeReader.decodeFromVideoDevice(null, videoRef.current, (result) => {
        if (result) {
          const code = result.getText();
          console.log("Barcode detected:", code);
          handleBarcodeDetected(code);
        }
      });
    } catch (error) {
      console.error("Scanner error:", error);
      setError("The camera scanner could not start. Enter the barcode by hand instead.");
    }
  };

  // Handle barcode detection
  const handleBarcodeDetected = (code: string) => {
    setScanResult(code);
    stopScanner();
    lookupProduct(code);
  };

  // Start scanner
  const startScanner = async () => {
    if (!scannerActive) {
      setScannerActive(true);
      setError('');
      await initializeCamera();
      await initializeBarcodeScanner();
    }
  };

  // Stop scanner
  const stopScanner = () => {
    if (codeReaderRef.current) {
      try {
        codeReaderRef.current.reset();
      } catch (error) {
        console.error("Error stopping scanner:", error);
      }
      codeReaderRef.current = null;
    }
    stopCamera();
    setScannerActive(false);
  };

  // Lookup product by barcode
  const lookupProduct = async (barcode: string) => {
    setIsLoading(true);
    setError('');
    
    try {
      // Try API first
      const response = await fetch(`/api/barcode-lookup?barcode=${barcode}`);
      
      if (response.ok) {
        const data = await response.json();
        setProductData(data.product);
      } else {
        throw new Error('API request failed');
      }
    } catch (error) {
      console.error('Barcode lookup failed:', error);
      setError('We could not find details for this barcode. Please check the number and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // Handle manual barcode entry
  const handleManualLookup = () => {
    if (manualBarcode.trim()) {
      setScanResult(manualBarcode);
      lookupProduct(manualBarcode);
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopScanner();
    };
  }, []);

  // Save each successful lookup so the "Recent Scans" list shows real activity
  // from this browser. No rating is stored: the ratings in this app are mock data.
  useEffect(() => {
    if (!productData?.name) return;
    addScanHistory({ barcode: productData.barcode || scanResult, name: productData.name });
    resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [productData, scanResult]);

  return (
    <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-6">
        <div className="flex items-center justify-center space-x-2 mb-2">
          <Users className="w-6 h-6" />
          <h2 className="text-xl font-bold">Product scanner</h2>
        </div>
        <p className="text-blue-100 text-sm text-center">
          Scan a product to look up its details
        </p>
      </div>

      {/* Scanner Section */}
      <div className="p-6">
        {!scannerActive ? (
          <div className="text-center">
            <Button
              onClick={startScanner}
              className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg flex items-center justify-center mx-auto space-x-2"
              size="lg"
            >
              <Camera className="w-5 h-5" />
              <span>Start Camera Scanner</span>
            </Button>
          </div>
        ) : (
          <div className="relative">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              className="w-full h-64 object-cover rounded-lg bg-black"
            />
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="border-2 border-blue-500 bg-blue-500/20 rounded-lg w-48 h-32 flex items-center justify-center">
                <Package className="w-8 h-8 text-blue-500" />
              </div>
            </div>
            <Button
              onClick={stopScanner}
              variant="destructive"
              size="sm"
              className="absolute top-2 right-2"
            >
              <X className="w-4 h-4" />
            </Button>
            <div className="absolute bottom-2 left-2 right-2 bg-black/50 text-white text-xs p-2 rounded">
              Point camera at product barcode
            </div>
          </div>
        )}

        {hasPermission === false && (
          <div className="mt-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
            Camera access denied. Please allow camera permissions and refresh the page.
          </div>
        )}
      </div>

      {/* Manual Entry Section */}
      <div className="px-6 pb-4">
        <form
          className="border-t pt-4"
          onSubmit={(event) => {
            event.preventDefault();
            handleManualLookup();
          }}
        >
          <Label htmlFor="barcode-input" className="mb-2 block text-sm font-medium text-gray-700">
            Or type the barcode number
          </Label>
          <div className="flex space-x-2">
            <Input
              id="barcode-input"
              type="text"
              autoComplete="off"
              value={manualBarcode}
              onChange={(e) => setManualBarcode(e.target.value)}
              placeholder="For example, 049000042566"
              className="flex-1"
            />
            <Button
              type="submit"
              disabled={!manualBarcode.trim() || isLoading}
              variant="outline"
              size="icon"
              aria-label="Look up barcode"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            </Button>
          </div>
        </form>
      </div>

      {/* Results Section */}
      {scanResult && (
        <div className="px-6 pb-4">
          <Card>
            <CardContent className="p-3">
              <h3 className="text-sm font-medium text-gray-700 mb-1">
                Scanned Barcode:
              </h3>
              <p className="text-lg font-mono bg-gray-100 p-2 rounded">{scanResult}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Loading State */}
      {isLoading && (
        <div className="px-6 pb-4">
          <div className="flex items-center justify-center py-8">
            <Loader2 className="animate-spin mr-2 w-5 h-5" />
            <span>Looking up product...</span>
          </div>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="px-6 pb-4">
          <div role="alert" className="bg-red-100 border border-red-400 text-red-700 px-3 py-2 rounded">
            {error}
          </div>
        </div>
      )}

      {/* Product Data with Social Proof */}
      {productData && (
        <div ref={resultRef} className="px-6 pb-4">
          <Card className="border-green-200">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg text-green-800 flex items-center">
                <CheckCircle className="w-5 h-5 mr-2" />
                Product Found!
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Product Image */}
              <div className="w-full h-32 bg-gray-100 rounded-md flex items-center justify-center">
                <Package className="w-12 h-12 text-gray-400" />
              </div>
              
              {/* Product Info */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-bold text-lg">{productData.name}</h3>
                </div>
                <p className="text-2xl font-bold text-green-600">{productData.price}</p>
                
                {productData.brand && (
                  <p className="text-sm text-gray-600">
                    <span className="font-medium">Brand:</span> {productData.brand}
                  </p>
                )}
              </div>

              {/* Barcode Info */}
              <div className="text-xs text-gray-500 bg-gray-50 p-2 rounded">
                <span className="font-medium">Barcode:</span> {productData.barcode}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Reset Button */}
      {(scanResult || productData || error) && (
        <div className="px-6 pb-6">
          <Button
            onClick={() => {
              setScanResult('');
              setManualBarcode('');
              setProductData(null);
              setError('');
            }}
            variant="outline"
            className="w-full"
          >
            Scan Another Product
          </Button>
        </div>
      )}
    </div>
  );
};

export default SocialProofScanner;
