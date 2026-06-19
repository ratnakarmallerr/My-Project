import React, { useState, useRef, useEffect } from 'react';
import { drawQRCodeOnCanvas, DrawOptions } from '../lib/qr';
import { Upload, ChevronDown, Check, Sparkles, RefreshCw, Smartphone, CircleAlert, HelpCircle } from 'lucide-react';

interface QRConfiguratorProps {
  key?: any;
  initialValues?: Partial<DrawOptions> & { websiteUrl: string; label: string };
  onSave: (config: any) => void;
  isSaving: boolean;
  saveStatusText: string;
}

export default function QRConfigurator({ initialValues, onSave, isSaving, saveStatusText }: QRConfiguratorProps) {
  const [websiteUrl, setWebsiteUrl] = useState(initialValues?.websiteUrl || 'https://google.com');
  const [label, setLabel] = useState(initialValues?.label || 'Google Search');
  
  // Custom states matching DrawOptions
  const [shape, setShape] = useState<'square' | 'round' | 'rectangle'>(initialValues?.shape || 'square');
  const [dotStyle, setDotStyle] = useState<'classic' | 'rounded' | 'classy' | 'gapped' | 'star' | 'diamond'>(initialValues?.dotStyle || 'classic');
  const [eyeStyle, setEyeStyle] = useState<'square' | 'rounded' | 'circle' | 'shield'>(initialValues?.eyeStyle || 'square');
  const [colorDark, setColorDark] = useState(initialValues?.colorDark || '#1d4ed8'); // Classic deep blue
  const [colorLight, setColorLight] = useState(initialValues?.colorLight || '#ffffff');
  const [gradientColor, setGradientColor] = useState(initialValues?.gradientColor || '#6366f1'); // Indigp
  const [gradientType, setGradientType] = useState<'linear' | 'radial' | 'none'>(initialValues?.gradientType || 'linear');
  const [logoBase64, setLogoBase64] = useState<string | undefined>(initialValues?.logoBase64);
  const [logoSizePercent, setLogoSizePercent] = useState<number>(initialValues?.logoSizePercent || 18);
  const [frameStyle, setFrameStyle] = useState<'none' | 'phone' | 'minimal' | 'badge'>(initialValues?.frameStyle || 'badge');
  const [frameText, setFrameText] = useState(initialValues?.frameText || 'Scan Me');

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [downloadNotification, setDownloadNotification] = useState<string | null>(null);

  // Redraw QR Code on config modification
  useEffect(() => {
    if (canvasRef.current) {
      drawQRCodeOnCanvas(canvasRef.current, websiteUrl, {
        shape,
        dotStyle,
        eyeStyle,
        colorDark,
        colorLight,
        gradientColor,
        gradientType,
        logoBase64,
        logoSizePercent,
        frameStyle,
        frameText,
      }).catch(err => {
        console.error("QR Code rendering failed", err);
      });
    }
  }, [websiteUrl, shape, dotStyle, eyeStyle, colorDark, colorLight, gradientColor, gradientType, logoBase64, logoSizePercent, frameStyle, frameText]);

  // Handle Logo uploading
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        setLogoBase64(base64);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDownload = () => {
    if (canvasRef.current) {
      try {
        const dataUrl = canvasRef.current.toDataURL('image/png');
        const link = document.createElement('a');
        link.download = `qr-${label.replace(/[^a-z0-9]/gi, '_').toLowerCase() || 'code'}.png`;
        link.href = dataUrl;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        // Display success confirmation message required by prompt: "It should show a message downloaded qr code successfully once it is downloaded"
        setDownloadNotification("Downloaded QR code successfully!");
        setTimeout(() => setDownloadNotification(null), 4000);
      } catch (err) {
        console.error("Failed to download image", err);
      }
    }
  };

  const handleSaveClick = () => {
    onSave({
      websiteUrl,
      label,
      shape,
      dotStyle,
      eyeStyle,
      colorDark,
      colorLight,
      gradientColor,
      gradientType,
      logoBase64,
      logoSizePercent,
      frameStyle,
      frameText,
    });
  };

  return (
    <div id="configurator-wrapper" className="grid grid-cols-1 lg:grid-cols-12 gap-8 max-w-7xl mx-auto px-4 py-6 font-sans">
      
      {/* 1. LEFT SIDE: DESIGN CONTROLS PANEL */}
      <div id="controls-panel" className="lg:col-span-7 space-y-6">
        
        {/* Destination & Label Section */}
        <div className="bg-white dark:bg-[#1E293B]/50 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
          <h3 className="text-xs font-bold tracking-widest text-slate-400 dark:text-slate-500 uppercase font-display">1. Destination Details</h3>
          
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">WEBSITE URL</label>
            <input
              type="url"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              placeholder="https://example.com"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F172A] text-sm focus:outline-none focus:border-blue-500 transition-colors font-mono"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">CUSTOM QR LABEL</label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="My Portfolio Website"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F172A] text-sm focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>
        </div>

        {/* Custom Shape customization options */}
        <div className="bg-white dark:bg-[#1E293B]/50 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-6">
          <div>
            <h3 className="text-xs font-bold tracking-widest text-slate-400 dark:text-slate-500 uppercase font-display mb-3">2. Geometry & Style Customization</h3>
            
            {/* Main Canvas shape selector (Round, Square, Rectangle) */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block">CANVAS SHAPE PROFILE</label>
              <div className="grid grid-cols-3 gap-2.5">
                {(['square', 'round', 'rectangle'] as const).map((s) => (
                  <button
                    key={s}
                    id={`shape-btn-${s}`}
                    onClick={() => setShape(s)}
                    className={`py-2 px-3 rounded-xl border text-xs font-medium capitalize transition-all cursor-pointer ${
                      shape === s
                        ? 'border-blue-500 bg-blue-500/10 text-blue-600 dark:text-blue-400 ring-2 ring-blue-500/30'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-[#0F172A] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* CHOOSE YOUR SHAPE FEATURES */}
          <div className="space-y-4">
            <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1 font-display uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-blue-500" />
              Dot Style & Corner Eye Designs
            </h4>

            {/* Micro Dot patterns */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">QR DOT BLOCK FORMAT</label>
              <div className="grid grid-cols-3 gap-2">
                {(['classic', 'rounded', 'classy', 'gapped', 'star', 'diamond'] as const).map((dot) => (
                  <button
                    key={dot}
                    id={`dot-btn-${dot}`}
                    onClick={() => setDotStyle(dot)}
                    className={`py-2 px-2 rounded-lg border text-[11px] font-medium capitalize transition-all cursor-pointer ${
                      dotStyle === dot
                        ? 'border-blue-500 bg-blue-600 text-white dark:border-blue-500 dark:bg-blue-600/10 dark:text-blue-400 shadow-[0_0_15px_rgba(59,130,246,0.3)]'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-[#0F172A] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {dot}
                  </button>
                ))}
              </div>
            </div>

            {/* Finder pattern Eye designs */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">CORNER EYE DESIGN</label>
              <div className="grid grid-cols-4 gap-2">
                {(['square', 'rounded', 'circle', 'shield'] as const).map((eye) => (
                  <button
                    key={eye}
                    id={`eye-btn-${eye}`}
                    onClick={() => setEyeStyle(eye)}
                    className={`py-2 px-2 rounded-lg border text-[11px] font-medium capitalize transition-all cursor-pointer ${
                      eyeStyle === eye
                        ? 'border-blue-500 bg-blue-600 text-white dark:border-blue-500 dark:bg-blue-600/10 dark:text-blue-400 shadow-[0_0_15px_rgba(59,130,246,0.3)]'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-[#0F172A] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {eye}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Brand Theme of Visuals (Colors) */}
        <div className="bg-white dark:bg-[#1E293B]/50 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
          <h3 className="text-xs font-bold tracking-widest text-slate-400 dark:text-slate-500 uppercase font-display">3. Brand Colors & Gradient</h3>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: colorDark }}></span>
                FOREGROUND COLOR
              </label>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={colorDark}
                  onChange={(e) => setColorDark(e.target.value)}
                  className="w-10 h-9 p-0.5 border border-slate-200 dark:border-slate-800 bg-transparent rounded-lg cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  value={colorDark.toUpperCase()}
                  onChange={(e) => setColorDark(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F172A] text-xs font-mono focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: colorLight }}></span>
                CANVAS BACKGROUND
              </label>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={colorLight}
                  onChange={(e) => setColorLight(e.target.value)}
                  className="w-10 h-9 p-0.5 border border-slate-200 dark:border-slate-800 bg-transparent rounded-lg cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  value={colorLight.toUpperCase()}
                  onChange={(e) => setColorLight(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F172A] text-xs font-mono focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">ACTIVE SHADING GRADIENT</label>
              <select
                value={gradientType}
                onChange={(e) => setGradientType(e.target.value as any)}
                className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F172A] text-xs focus:outline-none focus:border-blue-500 cursor-pointer"
              >
                <option value="none">Solid Color Only</option>
                <option value="linear">Linear Shading Gradient</option>
                <option value="radial">Radial Target Gradient</option>
              </select>
            </div>

            {gradientType !== 'none' && (
              <div className="space-y-1.5 animate-fadeIn">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: gradientColor }}></span>
                  GRADIENT SECONDARY
                </label>
                <div className="flex gap-2">
                  <input
                    type="color"
                    value={gradientColor}
                    onChange={(e) => setGradientColor(e.target.value)}
                    className="w-10 h-9 p-0.5 border border-slate-200 dark:border-slate-800 bg-transparent rounded-lg cursor-pointer shrink-0"
                  />
                  <input
                    type="text"
                    value={gradientColor.toUpperCase()}
                    onChange={(e) => setGradientColor(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F172A] text-xs font-mono focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Branding & Logo Uploader Section */}
        <div className="bg-white dark:bg-[#1E293B]/50 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-xs font-bold tracking-widest text-slate-400 dark:text-slate-500 uppercase font-display">4. Anchor Logo Branding</h3>
            {logoBase64 && (
              <button
                onClick={() => setLogoBase64(undefined)}
                className="text-[11px] font-semibold text-rose-500 dark:text-rose-400 hover:underline cursor-pointer"
              >
                Clear Logo
              </button>
            )}
          </div>

          <div 
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-blue-400 rounded-xl p-6 flex flex-col items-center justify-center gap-2 bg-slate-50/50 dark:bg-[#0F172A]/20 hover:bg-slate-50/80 dark:hover:bg-[#0F172A]/45 cursor-pointer transition-colors"
          >
            {logoBase64 ? (
              <div className="flex items-center gap-3">
                <img src={logoBase64} alt="Preview logo" className="w-10 h-10 object-contain rounded-lg border border-slate-200 bg-white" />
                <div className="text-left">
                  <p className="text-xs font-medium text-slate-700 dark:text-slate-200 font-display">Custom logo attached</p>
                  <p className="text-[10px] text-slate-400">Centered inline on QR matrix</p>
                </div>
              </div>
            ) : (
              <>
                <div className="w-8 h-8 flex items-center justify-center bg-slate-200 dark:bg-slate-800 rounded-lg text-slate-500 dark:text-slate-300 text-lg font-bold transition-all hover:scale-105">+</div>
                <p className="text-[10px] text-slate-400 text-center uppercase tracking-tight leading-normal">
                  Upload PNG/SVG<br/>(Max 2MB)
                </p>
              </>
            )}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleLogoUpload}
              accept="image/*"
              className="hidden"
            />
          </div>

          {logoBase64 && (
            <div className="space-y-1.5 animate-fadeIn">
              <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
                <span>LOGO FOOTPRINT SIZE</span>
                <span className="font-mono">{logoSizePercent}%</span>
              </div>
              <input
                type="range"
                min="10"
                max="25"
                value={logoSizePercent}
                onChange={(e) => setLogoSizePercent(Number(e.target.value))}
                className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-600"
              />
            </div>
          )}
        </div>

        {/* Frames and Call to Actions */}
        <div className="bg-white dark:bg-[#1E293B]/50 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
          <h3 className="text-xs font-bold tracking-widest text-slate-400 dark:text-slate-500 uppercase font-display">5. Frame & Title Frame</h3>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">FRAME WRAPPER</label>
              <select
                value={frameStyle}
                onChange={(e) => setFrameStyle(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F172A] text-xs focus:outline-none focus:border-blue-500 cursor-pointer"
              >
                <option value="none">No Frame Layout</option>
                <option value="phone">Smart Phone Mockup Frame</option>
                <option value="minimal">Minimal Subtitle Frame</option>
                <option value="badge">Card Badge Callout</option>
              </select>
            </div>

            {frameStyle !== 'none' && (
              <div className="space-y-1.5 animate-fadeIn">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">QR HEADER/FOOTER TEXT</label>
                <input
                  type="text"
                  value={frameText}
                  onChange={(e) => setFrameText(e.target.value)}
                  placeholder="SCAN ME"
                  className="w-full px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F172A] text-xs focus:outline-none focus:border-blue-500"
                />
              </div>
            )}
          </div>
        </div>

      </div>

      {/* 2. RIGHT SIDE: STAGE PREVIEW PANEL */}
      <div id="preview-panel" className="lg:col-span-5 space-y-6">
        <div className="bg-white dark:bg-[#1E293B]/50 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xl sticky top-24 flex flex-col items-center relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(59,130,246,0.05)_0%,_transparent_70%)] pointer-events-none"></div>
          
          <h3 className="text-xs font-bold tracking-widest text-slate-400 dark:text-slate-500 uppercase mb-4 self-start font-display">Active Live Canvas</h3>
          
          {/* Output Canvas */}
          <div className="p-6 bg-white dark:bg-[#0F172A]/40 border border-slate-100 dark:border-slate-800 rounded-2xl shadow-inner max-w-full overflow-hidden flex items-center justify-center transition-all z-10">
            <canvas
              ref={canvasRef}
              id="qr-preview-canvas"
              className="max-w-full h-auto bg-transparent object-contain transition-all"
            />
          </div>

          <div className="w-full mt-6 space-y-3 z-10">
            <button
              onClick={handleDownload}
              className="w-full py-3.5 px-4 rounded-xl bg-slate-900 border border-slate-800 hover:bg-slate-850 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-950 font-bold text-sm tracking-wide shadow-md transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              🚀 Download High-Res QR
            </button>

            <button
              onClick={handleSaveClick}
              disabled={isSaving}
              className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-sm tracking-wide shadow-lg shadow-blue-500/20 transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  {saveStatusText}
                </>
              ) : (
                <>
                  💾 Encrypt & Sync with Vault
                </>
              )}
            </button>
          </div>

          {/* Toast Notification for downloaded QR successfully */}
          {downloadNotification && (
            <div id="download-success-toast" className="w-[100%] mt-4 p-3 bg-green-500/10 text-green-600 dark:text-green-400 border border-green-500/20 text-xs font-medium rounded-xl flex items-center gap-2.5 shadow-md animate-bounce justify-center z-10">
              <Check className="w-4 h-4 shrink-0" />
              <span className="text-xs font-semibold">{downloadNotification}</span>
            </div>
          )}

          <div className="w-full mt-4 p-3 rounded-lg bg-slate-50 dark:bg-[#0F172A]/50 text-[10px] text-slate-400 dark:text-slate-500 font-mono text-center flex items-center justify-center gap-1.5 border border-slate-100 dark:border-slate-850 z-10">
            <Smartphone className="w-3.5 h-3.5 text-blue-500" /> Fully optimized for mobile scans
          </div>
        </div>
      </div>

    </div>
  );
}
