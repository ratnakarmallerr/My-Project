export interface QRCodeEntry {
  id: string;
  userId: string;
  label: string;      // Note: This is stored encrypted in Firestore
  websiteUrl: string; // Note: This is stored encrypted in Firestore
  shape: 'square' | 'round' | 'rectangle';
  dotStyle: 'classic' | 'rounded' | 'classy' | 'gapped' | 'star' | 'diamond';
  eyeStyle: 'square' | 'rounded' | 'circle' | 'shield';
  colorDark: string;
  colorLight: string;
  gradientColor?: string;
  gradientType: 'linear' | 'radial' | 'none';
  frameStyle: 'none' | 'phone' | 'minimal' | 'badge';
  frameText?: string;
  logoBase64?: string;
  logoSizePercent?: number;
  createdAt: string;
  isOfflineOnly?: boolean; // True if it has not been saved/updated to Firebase yet
}

export interface UserSession {
  uid: string;
  email: string | null;
  displayName: string | null;
  isOfflineGuest: boolean;
  masterKey: string; // Dynamic key used for client-side encryption & decryption
}
