export type Occasion = 'Casual' | 'Office' | 'Party Wear' | 'Formal' | 'Date Night' | 'Sporty';

export interface OutfitRecommendation {
  id: string;
  occasion: Occasion;
  gender: string;
  weather: string;
  colors: string[];
  items: {
    top: string;
    bottom: string;
    outerwear?: string;
    footwear: string;
    accessories: string[];
  };
  stylingTips: string;
  imagePrompt: string;
  imageUrl?: string;
  timestamp: number;
}

export interface FavoriteLook {
  id: string;
  recommendation: OutfitRecommendation;
  savedAt: number;
}
