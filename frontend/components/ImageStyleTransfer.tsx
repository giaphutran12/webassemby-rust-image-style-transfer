"use client";

import { useState, useRef } from "react";
import {
  Upload,
  Image as ImageIcon,
  Download,
  Sparkles,
  Loader2,
} from "lucide-react";
import {
  runFastStyleOnnx,
  runAdversarialInception,
  type FastStyleId,
} from "../lib/onnx-style";

interface StyleTransferResult {
  success: boolean;
  message: string;
  processed_image_data?: string;
}

const styles = [
  // ONNX fast styles
  {
    id: "onnx_udnie",
    name: "Udnie",
    description: "Fast neural style model",
    color: "from-indigo-500 to-blue-400",
  },
  {
    id: "onnx_candy",
    name: "Candy",
    description: "Fast neural style model",
    color: "from-pink-500 to-rose-400",
  },
  {
    id: "onnx_mosaic",
    name: "Mosaic",
    description: "Fast neural style model",
    color: "from-emerald-500 to-teal-400",
  },
  {
    id: "onnx_rain-princess",
    name: "Rain Princess",
    description: "Romantic painterly style",
    color: "from-purple-500 to-pink-400",
  },
  {
    id: "onnx_pointilism",
    name: "Pointilism",
    description: "Pointillist painting style",
    color: "from-yellow-500 to-orange-400",
  },
  {
    id: "onnx_adv-inception",
    name: "What is it?",
    description: "Names what is in the photo (95 MB download)",
    color: "from-red-500 to-pink-400",
  },
];

export default function ImageStyleTransfer() {
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>("");
  const [selectedStyle, setSelectedStyle] = useState<string>("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<StyleTransferResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && file.type.startsWith("image/")) {
      setSelectedImage(file);
      const reader = new FileReader();
      reader.onload = (e) => {
        setImagePreview(e.target?.result as string);
      };
      reader.readAsDataURL(file);
      setResult(null);
    }
  };

  const handleStyleSelect = (styleId: string) => {
    setSelectedStyle(styleId);
    setResult(null);
  };

  const processImage = async () => {
    if (!selectedImage || !selectedStyle) return;

    setIsProcessing(true);
    setResult(null);
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

    try {
      const modelId = selectedStyle.replace("onnx_", "");
      setResult(
        modelId === "adv-inception"
          ? { success: true, message: await runAdversarialInception(imagePreview) }
          : {
              success: true,
              message: styles.find((s) => s.id === selectedStyle)?.name ?? modelId,
              processed_image_data: await runFastStyleOnnx(
                imagePreview,
                modelId as FastStyleId
              ),
            }
      );
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      console.error(`[style] ${selectedStyle} failed: ${reason}`);
      setResult({ success: false, message: `That did not work: ${reason}` });
    } finally {
      setIsProcessing(false);
    }
  };

  const downloadResult = () => {
    if (!result?.processed_image_data) return;

    const link = document.createElement("a");
    link.href = result.processed_image_data;
    link.download = `style-transfer-${selectedStyle}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const resetAll = () => {
    setSelectedImage(null);
    setImagePreview("");
    setSelectedStyle("");
    setResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <div className="max-w-6xl mx-auto py-12">
      <div className="grid lg:grid-cols-2 gap-8">
        {/* Left Column - Image Upload and Style Selection */}
        <div className="space-y-6">
          {/* Image Upload */}
          <div className="card">
            <h3 className="text-xl font-semibold text-white mb-4">
              Upload Image
            </h3>

            {!imagePreview ? (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-white/20 rounded-lg p-8 text-center cursor-pointer hover:border-accent-500/50 hover:bg-white/5 transition-colors"
              >
                <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-200 mb-2">Click to upload an image</p>
                <p className="text-sm text-gray-400">Supports JPG, PNG, WebP</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="relative">
                  <img
                    src={imagePreview}
                    alt="Preview"
                    className="w-full h-64 object-cover rounded-lg shadow-lifted"
                  />
                  <button
                    onClick={resetAll}
                    aria-label="Remove the photo"
                    className="absolute top-2 right-2 bg-red-500 text-white rounded-full h-11 w-11 hover:bg-red-600 transition-colors shadow"
                  >
                    ×
                  </button>
                </div>
                <p className="text-sm text-gray-300">
                  Selected: {selectedImage?.name}
                </p>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="hidden"
            />
          </div>

          {/* Style Selection */}
          <div className="card">
            <h3 className="text-xl font-semibold text-white mb-4">
              Choose Style
            </h3>
            <div className="grid gap-3">
              {styles.map((style) => (
                <button
                  key={style.id}
                  onClick={() => handleStyleSelect(style.id)}
                  className={`p-4 rounded-lg border-2 text-left transition-all backdrop-blur ${
                    selectedStyle === style.id
                      ? "border-accent-500/70 bg-white/5"
                      : "border-white/10 hover:border-white/20"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-4 h-4 rounded-full bg-gradient-to-r ${style.color}`}
                    />
                    <div>
                      <h4 className="font-semibold text-white">{style.name}</h4>
                      <p className="text-sm text-gray-300">
                        {style.description}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Process Button */}
          <button
            onClick={processImage}
            disabled={!selectedImage || !selectedStyle || isProcessing}
            className="w-full btn-primary disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-[0.98] shadow-[0_0_24px_rgba(168,85,247,0.35)] hover:shadow-[0_0_36px_rgba(59,130,246,0.55)] relative z-10"
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5 relative z-10" />
                Apply Style Transfer
              </>
            )}
          </button>

          {/* Reset Button */}
          <button onClick={resetAll} className="w-full btn-secondary">
            Reset All
          </button>
        </div>

        {/* Right Column - Results */}
        <div className="space-y-6">
          <div ref={resultsRef} className="card scroll-mt-6">
            <h3 className="text-xl font-semibold text-white mb-4">Results</h3>

            {!result && !isProcessing && (
              <div className="text-center py-12 text-gray-400">
                <ImageIcon className="w-16 h-16 mx-auto mb-4 text-gray-400" />
                <p>Upload an image and select a style to see results</p>
              </div>
            )}

            {isProcessing && (
              <div className="text-center py-12">
                <Loader2 className="w-16 h-16 mx-auto mb-4 text-accent-500 animate-spin" />
                <p className="text-lg font-medium text-gray-200">
                  Processing your image...
                </p>
                <p className="text-gray-400">This may take a few seconds</p>
              </div>
            )}

            {result && (
              <div className="space-y-4">
                <div
                  className={`p-4 rounded-lg ${
                    result.success
                      ? "bg-emerald-500/15 text-emerald-300"
                      : "bg-rose-500/15 text-rose-300"
                  }`}
                >
                  <p className="whitespace-pre-line font-medium">{result.message}</p>
                </div>

                {result.success && result.processed_image_data && (
                  <>
                    <div className="relative">
                      <img
                        src={result.processed_image_data}
                        alt={`Your photo painted in the style of ${result.message}`}
                        className="h-auto w-full rounded-lg shadow-lifted"
                      />
                    </div>

                    <button
                      onClick={downloadResult}
                      className="w-full btn-primary flex items-center justify-center gap-2 animate-glow"
                    >
                      <Download className="w-5 h-5" />
                      Download Result
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
