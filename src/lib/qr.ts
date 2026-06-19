import qrcode from 'qrcode';

export interface DrawOptions {
  shape: 'square' | 'round' | 'rectangle';
  dotStyle: 'classic' | 'rounded' | 'classy' | 'gapped' | 'star' | 'diamond';
  eyeStyle: 'square' | 'rounded' | 'circle' | 'shield';
  colorDark: string;
  colorLight: string;
  gradientColor?: string;
  gradientType?: 'linear' | 'radial' | 'none';
  logoBase64?: string;
  logoSizePercent?: number; // 10 to 25
  frameStyle: 'none' | 'phone' | 'minimal' | 'badge';
  frameText?: string;
}

function isFinderPattern(row: number, col: number, size: number): boolean {
  // Top-Left (0,0 to 6,6)
  if (row <= 6 && col <= 6) return true;
  // Top-Right (size-7, 0 to size-1, 6 is Top-Right col index size-7 to size-1, row index 0 to 6)
  if (row <= 6 && col >= size - 7) return true;
  // Bottom-Left (row size-7 to size-1, col 0 to 6)
  if (row >= size - 7 && col <= 6) return true;
  return false;
}

export function drawQRCodeOnCanvas(
  canvas: HTMLCanvasElement,
  text: string,
  options: DrawOptions
): Promise<void> {
  return new Promise((resolve, reject) => {
    try {
      if (!canvas) return reject('No canvas element provided');
      
      const qr = qrcode.create(text || 'https://example.com', { errorCorrectionLevel: 'H' });
      const size = qr.modules.size;
      
      // Calculate sizes
      const baseQRSize = 400; // Native size of QR Code
      let canvasWidth = baseQRSize;
      let canvasHeight = baseQRSize;
      
      // Adjust canvas size based on shape setting
      if (options.shape === 'rectangle') {
        canvasWidth = 500;
        canvasHeight = 400;
      }
      
      // Additional padding for frame styles
      let qrPadding = 30;
      let topPadding = qrPadding;
      let bottomPadding = qrPadding;
      let leftPadding = qrPadding;
      let rightPadding = qrPadding;
      
      if (options.frameStyle === 'badge') {
        bottomPadding = 90; // extra space for text below
      } else if (options.frameStyle === 'phone') {
        topPadding = 50;
        bottomPadding = 50;
        leftPadding = 35;
        rightPadding = 35;
      } else if (options.frameStyle === 'minimal') {
        bottomPadding = 60;
      }
      
      const finalWidth = canvasWidth + leftPadding + rightPadding;
      const finalHeight = canvasHeight + topPadding + bottomPadding;
      
      // Configure high-DPI canvas
      const dpr = 2; // Fixed high-resolution scaling
      canvas.width = finalWidth * dpr;
      canvas.height = finalHeight * dpr;
      canvas.style.width = `${finalWidth}px`;
      canvas.style.height = `${finalHeight}px`;
      
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject('Could not get 2D context');
      
      ctx.scale(dpr, dpr);
      
      // 1. Draw overall canvas background based on canvas shape (round/square/rectangle)
      ctx.clearRect(0, 0, finalWidth, finalHeight);
      ctx.fillStyle = options.shape === 'round' ? '#ffffff00' : options.colorLight;
      
      if (options.shape === 'round') {
        ctx.beginPath();
        const rx = finalWidth / 2;
        const ry = finalHeight / 2;
        const radius = Math.min(finalWidth, finalHeight) / 2;
        ctx.arc(rx, ry, radius, 0, Math.PI * 2);
        ctx.fillStyle = options.colorLight;
        ctx.fill();
        ctx.clip(); // Clip all contents inside round canvas
      } else if (options.shape === 'rectangle') {
        // Draw elegant rounded rectangle container
        ctx.fillStyle = options.colorLight;
        const radius = 24;
        ctx.beginPath();
        ctx.roundRect(0, 0, finalWidth, finalHeight, radius);
        ctx.fill();
      } else {
        // Square shape
        ctx.fillStyle = options.colorLight;
        ctx.fillRect(0, 0, finalWidth, finalHeight);
      }
      
      // Draw background border / subtle accent
      ctx.lineWidth = 2;
      ctx.strokeStyle = `${options.colorDark}22`;
      if (options.shape === 'round') {
        ctx.beginPath();
        ctx.arc(finalWidth / 2, finalHeight / 2, Math.min(finalWidth, finalHeight) / 2 - 2, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.roundRect(4, 4, finalWidth - 8, finalHeight - 8, options.shape === 'rectangle' ? 20 : 12);
        ctx.stroke();
      }
      
      // Calculate cell dimensions
      const cellWidth = canvasWidth / size;
      const cellHeight = canvasHeight / size;
      
      // Setup logo bounds
      const logoPercent = options.logoSizePercent || 18;
      const logoUnits = Math.ceil(size * (logoPercent / 100));
      const logoGridStart = Math.floor((size - logoUnits) / 2);
      const logoGridEnd = logoGridStart + logoUnits;
      
      // Check if a single cell values are dark or light
      const isCellDark = (r: number, c: number): boolean => {
        if (r < 0 || r >= size || c < 0 || c >= size) return false;
        
        // Skip logo mask area
        if (options.logoBase64 && r >= logoGridStart && r < logoGridEnd && c >= logoGridStart && c < logoGridEnd) {
          return false;
        }
        
        if (typeof qr.modules.get === 'function') {
          return !!qr.modules.get(r, c);
        }
        if (qr.modules.data) {
          return !!qr.modules.data[r * size + c];
        }
        return false;
      };
      
      // Prepare foreground gradient
      let fillStyle: any = options.colorDark;
      if (options.gradientColor && options.gradientType && options.gradientType !== 'none') {
        const qrLeft = leftPadding;
        const qrTop = topPadding;
        if (options.gradientType === 'linear') {
          const gradient = ctx.createLinearGradient(qrLeft, qrTop, qrLeft + canvasWidth, qrTop + canvasHeight);
          gradient.addColorStop(0, options.colorDark);
          gradient.addColorStop(1, options.gradientColor);
          fillStyle = gradient;
        } else if (options.gradientType === 'radial') {
          const qrCenterX = qrLeft + canvasWidth / 2;
          const qrCenterY = qrTop + canvasHeight / 2;
          const gradient = ctx.createRadialGradient(qrCenterX, qrCenterY, 50, qrCenterX, qrCenterY, canvasWidth / 1.5);
          gradient.addColorStop(0, options.colorDark);
          gradient.addColorStop(1, options.gradientColor);
          fillStyle = gradient;
        }
      }
      ctx.fillStyle = fillStyle;
      
      // 2. Render individual module cells (dots)
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (!isCellDark(r, c)) continue;
          
          // Finder eye cells are drawn separately for superior look
          if (isFinderPattern(r, c, size)) continue;
          
          const x = leftPadding + c * cellWidth;
          const y = topPadding + r * cellHeight;
          const w = cellWidth;
          const h = cellHeight;
          
          ctx.beginPath();
          if (options.dotStyle === 'rounded') {
            // Circle block
            const centerX = x + w / 2;
            const centerY = y + h / 2;
            const radius = Math.min(w, h) / 2 * 0.9;
            ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
            ctx.fill();
          } else if (options.dotStyle === 'classy') {
            // Elegant fluid leaf-shaped modules
            ctx.beginPath();
            ctx.moveTo(x + w / 2, y);
            ctx.quadraticCurveTo(x + w, y, x + w, y + h / 2);
            ctx.quadraticCurveTo(x + w, y + h, x + w / 2, y + h);
            ctx.quadraticCurveTo(x, y + h, x, y + h / 2);
            ctx.quadraticCurveTo(x, y, x + w / 2, y);
            ctx.fill();
          } else if (options.dotStyle === 'gapped') {
            // Gapped tiles
            ctx.fillRect(x + w * 0.08, y + h * 0.08, w * 0.84, h * 0.84);
          } else if (options.dotStyle === 'star') {
            // Little sparkle star shapes
            const cx = x + w / 2;
            const cy = y + h / 2;
            ctx.moveTo(cx, y);
            ctx.lineTo(cx + w * 0.15, cy - h * 0.15);
            ctx.lineTo(x + w, cy);
            ctx.lineTo(cx + w * 0.15, cy + h * 0.15);
            ctx.lineTo(cx, y + h);
            ctx.lineTo(cx - w * 0.15, cy + h * 0.15);
            ctx.lineTo(x, cy);
            ctx.lineTo(cx - w * 0.15, cy - h * 0.15);
            ctx.closePath();
            ctx.fill();
          } else if (options.dotStyle === 'diamond') {
            // Diamond elements
            const cx = x + w / 2;
            const cy = y + h / 2;
            ctx.moveTo(cx, y);
            ctx.lineTo(x + w, cy);
            ctx.lineTo(cx, y + h);
            ctx.lineTo(x, cy);
            ctx.closePath();
            ctx.fill();
          } else {
            // Classic default square
            ctx.fillRect(x, y, w, h);
          }
        }
      }
      
      // 3. Draw premium Finder Patterns (Eyes)
      const drawEye = (left: number, top: number) => {
        const eyeW = cellWidth * 7;
        const eyeH = cellHeight * 7;
        
        ctx.lineWidth = cellWidth * 1.0;
        ctx.strokeStyle = fillStyle;
        ctx.fillStyle = fillStyle;
        
        if (options.eyeStyle === 'circle') {
          // Circle Eye Outlines
          ctx.beginPath();
          ctx.arc(left + eyeW / 2, top + eyeH / 2, eyeW / 2 - cellWidth * 0.5, 0, Math.PI * 2);
          ctx.stroke();
          
          // Inner eyeball circle
          ctx.beginPath();
          ctx.arc(left + eyeW / 2, top + eyeH / 2, cellWidth * 1.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (options.eyeStyle === 'rounded' || options.eyeStyle === 'shield') {
          // Rounded Finder eye contours
          const rad = options.eyeStyle === 'shield' ? cellWidth * 3.5 : cellWidth * 2;
          ctx.beginPath();
          ctx.roundRect(
            left + cellWidth * 0.5,
            top + cellHeight * 0.5,
            eyeW - cellWidth,
            eyeH - cellHeight,
            rad
          );
          ctx.stroke();
          
          // Inner eyeball
          ctx.beginPath();
          ctx.roundRect(
            left + cellWidth * 2,
            top + cellHeight * 2,
            cellWidth * 3,
            cellHeight * 3,
            options.eyeStyle === 'shield' ? cellWidth * 1.5 : cellWidth * 1
          );
          ctx.fill();
        } else {
          // Classic layout: 7x7 outer square, 3x3 inner square, 5x5 hollow gap
          ctx.strokeRect(
            left + cellWidth * 0.5,
            top + cellHeight * 0.5,
            eyeW - cellWidth,
            eyeH - cellHeight
          );
          ctx.fillRect(
            left + cellWidth * 2,
            top + cellHeight * 2,
            cellWidth * 3,
            cellHeight * 3
          );
        }
      };
      
      // Draw standard three Finder Eyes
      drawEye(leftPadding, topPadding); // Top Left
      drawEye(leftPadding + (size - 7) * cellWidth, topPadding); // Top Right
      drawEye(leftPadding, topPadding + (size - 7) * cellHeight); // Bottom Left
      
      // 4. Draw customizable frame and text styles if required
      if (options.frameStyle !== 'none') {
        ctx.fillStyle = options.colorDark;
        ctx.strokeStyle = options.colorDark;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        const frameTitle = options.frameText || 'SCAN TO VISIT';
        
        if (options.frameStyle === 'badge') {
          // Premium scanning card layout with rounded badge footer
          const tagX = finalWidth / 2;
          const tagY = finalHeight - 50;
          
          // Badge background
          ctx.beginPath();
          ctx.roundRect(finalWidth / 2 - 120, tagY - 20, 240, 40, 20);
          ctx.fill();
          
          // Text inside badge (high-contrast text)
          ctx.fillStyle = options.colorLight;
          ctx.font = 'bold 15px system-ui, sans-serif';
          ctx.fillText(frameTitle.toUpperCase(), tagX, tagY);
        } else if (options.frameStyle === 'minimal') {
          // Sleek bottom subtitle frame
          ctx.font = '500 14px "JetBrains Mono", monospace';
          ctx.fillText(`• ${frameTitle} •`, finalWidth / 2, finalHeight - 30);
        } else if (options.frameStyle === 'phone') {
          // A phone mock structure
          ctx.lineWidth = 4;
          ctx.strokeStyle = `${options.colorDark}22`;
          ctx.beginPath();
          ctx.roundRect(10, 10, finalWidth - 20, finalHeight - 20, 40);
          ctx.stroke();
          
          // Speaker grill
          ctx.fillStyle = `${options.colorDark}33`;
          ctx.beginPath();
          ctx.roundRect(finalWidth / 2 - 30, 22, 60, 6, 3);
          ctx.fill();
          
          // Camera punch hook
          ctx.beginPath();
          ctx.arc(finalWidth / 2 + 45, 25, 4, 0, Math.PI * 2);
          ctx.fill();
          
          // Subtitle
          ctx.fillStyle = options.colorDark;
          ctx.font = "bold 13px system-ui, sans-serif";
          ctx.fillText(frameTitle.toUpperCase(), finalWidth / 2, finalHeight - 28);
        }
      }
      
      // 5. Draw logo inside the QR space
      if (options.logoBase64) {
        const logoImg = new Image();
        logoImg.onload = () => {
          const logoPxSize = canvasWidth * (logoPercent / 100);
          const logoX = leftPadding + (canvasWidth - logoPxSize) / 2;
          const logoY = topPadding + (canvasHeight - logoPxSize) / 2;
          
          // Outer logo border/mask circle / square
          ctx.fillStyle = options.colorLight;
          ctx.beginPath();
          // Draw mask with nice padding
          const shapeStyle = options.eyeStyle === 'circle' ? 'circle' : 'rounded';
          if (shapeStyle === 'circle') {
            ctx.arc(logoX + logoPxSize / 2, logoY + logoPxSize / 2, logoPxSize / 2 + 6, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.roundRect(logoX - 6, logoY - 6, logoPxSize + 12, logoPxSize + 12, 10);
            ctx.fill();
          }
          
          // Render logo image
          ctx.save();
          ctx.beginPath();
          if (shapeStyle === 'circle') {
            ctx.arc(logoX + logoPxSize / 2, logoY + logoPxSize / 2, logoPxSize / 2, 0, Math.PI * 2);
            ctx.clip();
          } else {
            ctx.roundRect(logoX, logoY, logoPxSize, logoPxSize, 8);
            ctx.clip();
          }
          
          ctx.drawImage(logoImg, logoX, logoY, logoPxSize, logoPxSize);
          ctx.restore();
          
          resolve();
        };
        logoImg.onerror = () => {
          console.error('Failed to load logo image');
          // Resolve anyway so generation doesn't block completely
          resolve();
        };
        logoImg.src = options.logoBase64;
      } else {
        resolve();
      }
    } catch (err) {
      console.error('QR rendering error:', err);
      reject(err);
    }
  });
}
