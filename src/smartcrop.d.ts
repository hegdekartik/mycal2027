declare module 'smartcrop' {
  export interface SmartCropResult {
    topCrop: {
      x: number;
      y: number;
      width: number;
      height: number;
      score: {
        detail: number;
        saturation: number;
        skin: number;
        boost: number;
        total: number;
      };
    };
  }

  export interface SmartCropOptions {
    width?: number;
    height?: number;
    minScale?: number;
    ruleOfThirds?: boolean;
  }

  const smartcrop: {
    crop(image: HTMLImageElement | HTMLCanvasElement, options?: SmartCropOptions): Promise<SmartCropResult>;
  };

  export default smartcrop;
}
