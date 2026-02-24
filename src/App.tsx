import React, { useState, useEffect } from 'react';
import { 
  Sparkles, 
  Shirt, 
  Footprints, 
  Watch, 
  Cloud, 
  Palette, 
  User, 
  ChevronRight, 
  Heart, 
  Trash2, 
  Loader2,
  Camera,
  History,
  Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI, Type } from "@google/genai";
import { Occasion, OutfitRecommendation, FavoriteLook } from './types';

// Initialize Gemini
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

const OCCASIONS: Occasion[] = ['Casual', 'Office', 'Party Wear', 'Formal', 'Date Night', 'Sporty'];
const GENDERS = ['Masculine', 'Feminine', 'Androgynous'];
const WEATHER_TYPES = ['Sunny', 'Rainy', 'Cold', 'Hot', 'Snowy'];

export default function App() {
  const [occasion, setOccasion] = useState<Occasion>('Casual');
  const [gender, setGender] = useState('Feminine');
  const [weather, setWeather] = useState('Sunny');
  const [colors, setColors] = useState<string[]>([]);
  const [colorInput, setColorInput] = useState('');
  
  const [loading, setLoading] = useState(false);
  const [imageLoading, setImageLoading] = useState(false);
  const [recommendation, setRecommendation] = useState<OutfitRecommendation | null>(null);
  const [favorites, setFavorites] = useState<FavoriteLook[]>([]);
  const [view, setView] = useState<'generate' | 'favorites' | 'lookbook'>('generate');

  useEffect(() => {
    fetchFavorites();
    // Handle URL params for deep linking
    const params = new URLSearchParams(window.location.search);
    const urlView = params.get('view');
    if (urlView === 'lookbook') setView('lookbook');
    if (urlView === 'favorites') setView('favorites');
    
    const urlOccasion = params.get('occasion') as Occasion;
    if (urlOccasion && OCCASIONS.includes(urlOccasion)) {
      setOccasion(urlOccasion);
    }
  }, []);

  const updateUrl = (newView: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set('view', newView);
    window.history.pushState({}, '', url);
    setView(newView as any);
  };

  const fetchFavorites = async () => {
    try {
      const res = await fetch('/api/favorites');
      const data = await res.json();
      setFavorites(data);
    } catch (error) {
      console.error('Failed to fetch favorites', error);
    }
  };

  const handleAddColor = () => {
    if (colorInput && !colors.includes(colorInput)) {
      setColors([...colors, colorInput]);
      setColorInput('');
    }
  };

  const removeColor = (c: string) => {
    setColors(colors.filter(item => item !== c));
  };

  const generateRecommendation = async () => {
    setLoading(true);
    try {
      const prompt = `Generate a high-end fashion outfit recommendation for a ${occasion} occasion. 
      Target gender expression: ${gender}. 
      Weather condition: ${weather}. 
      Preferred colors: ${colors.length > 0 ? colors.join(', ') : 'Any complementary colors'}.
      
      Provide a complete look including:
      1. A specific Top
      2. A specific Bottom
      3. Optional Outerwear
      4. Footwear
      5. Accessories (list at least 2)
      6. Professional styling tips
      7. A detailed image generation prompt that describes this exact outfit on a model in a high-fashion photography style.`;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              items: {
                type: Type.OBJECT,
                properties: {
                  top: { type: Type.STRING },
                  bottom: { type: Type.STRING },
                  outerwear: { type: Type.STRING },
                  footwear: { type: Type.STRING },
                  accessories: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ["top", "bottom", "footwear", "accessories"]
              },
              stylingTips: { type: Type.STRING },
              imagePrompt: { type: Type.STRING }
            },
            required: ["items", "stylingTips", "imagePrompt"]
          }
        }
      });

      const result = JSON.parse(response.text || '{}');
      const newRec: OutfitRecommendation = {
        id: Math.random().toString(36).substr(2, 9),
        occasion,
        gender,
        weather,
        colors,
        items: result.items,
        stylingTips: result.stylingTips,
        imagePrompt: result.imagePrompt,
        timestamp: Date.now()
      };
      
      setRecommendation(newRec);
      generateImage(newRec);
    } catch (error) {
      console.error('Generation failed', error);
    } finally {
      setLoading(false);
    }
  };

  const generateImage = async (rec: OutfitRecommendation) => {
    setImageLoading(true);
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
          parts: [{ text: rec.imagePrompt }],
        },
        config: {
          imageConfig: {
            aspectRatio: "3:4",
          }
        },
      });

      for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
          const imageUrl = `data:image/png;base64,${part.inlineData.data}`;
          setRecommendation(prev => prev ? { ...prev, imageUrl } : null);
          break;
        }
      }
    } catch (error) {
      console.error('Image generation failed', error);
    } finally {
      setImageLoading(false);
    }
  };

  const saveFavorite = async () => {
    if (!recommendation) return;
    try {
      await fetch('/api/favorites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: recommendation.id,
          recommendation
        })
      });
      fetchFavorites();
    } catch (error) {
      console.error('Failed to save', error);
    }
  };

  const deleteFavorite = async (id: string) => {
    try {
      await fetch(`/api/favorites/${id}`, { method: 'DELETE' });
      fetchFavorites();
    } catch (error) {
      console.error('Failed to delete', error);
    }
  };

  return (
    <div className="min-h-screen pb-20">
      {/* Header */}
      <header className="py-8 px-6 text-center">
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="inline-block"
        >
          <h1 className="text-5xl md:text-7xl font-serif gold-text-gradient mb-2">AURA STYLE</h1>
          <p className="text-gold-200/60 tracking-[0.3em] text-xs uppercase">AI-Powered Luxury Fashion Assistant</p>
        </motion.div>
      </header>

      {/* Navigation */}
      <nav className="flex justify-center gap-4 mb-12">
        <button 
          onClick={() => updateUrl('generate')}
          className={`flex items-center gap-2 px-6 py-2 rounded-full transition-all ${view === 'generate' ? 'bg-luxury-gold text-black' : 'text-gold-200/60 hover:text-luxury-gold'}`}
        >
          <Sparkles size={18} />
          <span>Designer</span>
        </button>
        <button 
          onClick={() => updateUrl('lookbook')}
          className={`flex items-center gap-2 px-6 py-2 rounded-full transition-all ${view === 'lookbook' ? 'bg-luxury-gold text-black' : 'text-gold-200/60 hover:text-luxury-gold'}`}
        >
          <Camera size={18} />
          <span>Lookbook</span>
        </button>
        <button 
          onClick={() => updateUrl('favorites')}
          className={`flex items-center gap-2 px-6 py-2 rounded-full transition-all ${view === 'favorites' ? 'bg-luxury-gold text-black' : 'text-gold-200/60 hover:text-luxury-gold'}`}
        >
          <History size={18} />
          <span>Closet</span>
        </button>
      </nav>

      <main className="max-w-6xl mx-auto px-6">
        <AnimatePresence mode="wait">
          {view === 'generate' ? (
            <motion.div 
              key="generate"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="grid grid-cols-1 lg:grid-cols-2 gap-12"
            >
              {/* Form Section */}
              <section className="space-y-8">
                <div className="luxury-card p-8 space-y-6">
                  <div className="space-y-4">
                    <label className="flex items-center gap-2 text-luxury-gold text-sm font-medium uppercase tracking-wider">
                      <Shirt size={16} />
                      Occasion
                    </label>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                      {OCCASIONS.map(o => (
                        <button
                          key={o}
                          onClick={() => setOccasion(o)}
                          className={`px-4 py-2 rounded-lg text-sm transition-all border ${occasion === o ? 'bg-luxury-gold/20 border-luxury-gold text-luxury-gold' : 'border-white/10 text-white/60 hover:border-white/30'}`}
                        >
                          {o}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-4">
                      <label className="flex items-center gap-2 text-luxury-gold text-sm font-medium uppercase tracking-wider">
                        <User size={16} />
                        Gender
                      </label>
                      <select 
                        value={gender}
                        onChange={(e) => setGender(e.target.value)}
                        className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-sm focus:outline-none focus:border-luxury-gold"
                      >
                        {GENDERS.map(g => <option key={g} value={g}>{g}</option>)}
                      </select>
                    </div>

                    <div className="space-y-4">
                      <label className="flex items-center gap-2 text-luxury-gold text-sm font-medium uppercase tracking-wider">
                        <Cloud size={16} />
                        Weather
                      </label>
                      <select 
                        value={weather}
                        onChange={(e) => setWeather(e.target.value)}
                        className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-sm focus:outline-none focus:border-luxury-gold"
                      >
                        {WEATHER_TYPES.map(w => <option key={w} value={w}>{w}</option>)}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <label className="flex items-center gap-2 text-luxury-gold text-sm font-medium uppercase tracking-wider">
                      <Palette size={16} />
                      Preferred Colors
                    </label>
                    <div className="flex gap-2">
                      <input 
                        type="text"
                        value={colorInput}
                        onChange={(e) => setColorInput(e.target.value)}
                        placeholder="e.g. Emerald, Gold"
                        className="flex-1 bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-sm focus:outline-none focus:border-luxury-gold"
                        onKeyPress={(e) => e.key === 'Enter' && handleAddColor()}
                      />
                      <button 
                        onClick={handleAddColor}
                        className="px-4 py-2 bg-white/10 rounded-lg hover:bg-white/20 transition-all"
                      >
                        Add
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {colors.map(c => (
                        <span key={c} className="flex items-center gap-2 px-3 py-1 bg-luxury-gold/10 border border-luxury-gold/30 rounded-full text-xs text-luxury-gold">
                          {c}
                          <button onClick={() => removeColor(c)} className="hover:text-white"><Trash2 size={12} /></button>
                        </span>
                      ))}
                    </div>
                  </div>

                  <button 
                    onClick={generateRecommendation}
                    disabled={loading}
                    className="w-full luxury-button-primary flex items-center justify-center gap-2"
                  >
                    {loading ? <Loader2 className="animate-spin" /> : <Sparkles size={20} />}
                    <span>{loading ? 'Designing Your Look...' : 'Generate Recommendation'}</span>
                  </button>
                </div>
              </section>

              {/* Result Section */}
              <section>
                <AnimatePresence mode="wait">
                  {recommendation ? (
                    <motion.div 
                      key={recommendation.id}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="space-y-6"
                    >
                      <div className="luxury-card">
                        <div className="relative aspect-[3/4] bg-white/5">
                          {imageLoading ? (
                            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 text-gold-200/40">
                              <Loader2 className="animate-spin" size={48} />
                              <p className="text-sm font-serif italic">Visualizing your style...</p>
                            </div>
                          ) : recommendation.imageUrl ? (
                            <img 
                              src={recommendation.imageUrl} 
                              alt="Outfit visualization" 
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 text-gold-200/20">
                              <Camera size={48} />
                              <p className="text-sm">Image generation failed</p>
                            </div>
                          )}
                          
                          <div className="absolute top-4 right-4">
                            <button 
                              onClick={saveFavorite}
                              className="p-3 bg-black/50 backdrop-blur-md rounded-full text-white hover:text-red-500 transition-all"
                            >
                              <Heart size={20} />
                            </button>
                          </div>
                        </div>

                        <div className="p-8 space-y-6">
                          <div className="flex justify-between items-start">
                            <div>
                              <h2 className="text-3xl font-serif text-luxury-gold">{recommendation.occasion} Ensemble</h2>
                              <p className="text-gold-200/40 text-xs uppercase tracking-widest mt-1">Curated by Aura AI</p>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-4">
                              <h3 className="text-sm font-medium text-luxury-gold uppercase tracking-wider flex items-center gap-2">
                                <Shirt size={14} /> The Pieces
                              </h3>
                              <ul className="space-y-2 text-sm text-white/80">
                                <li className="flex justify-between border-b border-white/5 pb-1">
                                  <span className="text-white/40">Top</span>
                                  <span className="text-right">{recommendation.items.top}</span>
                                </li>
                                <li className="flex justify-between border-b border-white/5 pb-1">
                                  <span className="text-white/40">Bottom</span>
                                  <span className="text-right">{recommendation.items.bottom}</span>
                                </li>
                                {recommendation.items.outerwear && (
                                  <li className="flex justify-between border-b border-white/5 pb-1">
                                    <span className="text-white/40">Outer</span>
                                    <span className="text-right">{recommendation.items.outerwear}</span>
                                  </li>
                                )}
                                <li className="flex justify-between border-b border-white/5 pb-1">
                                  <span className="text-white/40">Shoes</span>
                                  <span className="text-right">{recommendation.items.footwear}</span>
                                </li>
                              </ul>
                            </div>

                            <div className="space-y-4">
                              <h3 className="text-sm font-medium text-luxury-gold uppercase tracking-wider flex items-center gap-2">
                                <Watch size={14} /> Accessories
                              </h3>
                              <div className="flex flex-wrap gap-2">
                                {recommendation.items.accessories.map(a => (
                                  <span key={a} className="px-3 py-1 bg-white/5 rounded-md text-xs border border-white/10">
                                    {a}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>

                          <div className="pt-6 border-t border-white/10">
                            <h3 className="text-sm font-medium text-luxury-gold uppercase tracking-wider flex items-center gap-2 mb-3">
                              <Info size={14} /> Styling Advice
                            </h3>
                            <p className="text-sm text-white/70 leading-relaxed italic">
                              "{recommendation.stylingTips}"
                            </p>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-center p-12 border-2 border-dashed border-white/5 rounded-3xl">
                      <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mb-6">
                        <Sparkles className="text-luxury-gold/40" size={32} />
                      </div>
                      <h3 className="text-xl font-serif text-gold-200/60 mb-2">Ready for your transformation?</h3>
                      <p className="text-sm text-white/30 max-w-xs">Select your preferences and let our AI designer curate your next statement look.</p>
                    </div>
                  )}
                </AnimatePresence>
              </section>
            </motion.div>
          ) : view === 'lookbook' ? (
            <motion.div 
              key="lookbook"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-12"
            >
              <div className="text-center max-w-2xl mx-auto">
                <h2 className="text-4xl font-serif text-luxury-gold mb-4">The Aura Lookbook</h2>
                <p className="text-gold-200/60 text-sm">Explore curated styles across every dimension of life. Click any category to generate a personalized look instantly.</p>
                <div className="mt-6 flex justify-center">
                  <button 
                    onClick={() => {
                      const url = `${window.location.origin}${window.location.pathname}?view=lookbook`;
                      navigator.clipboard.writeText(url);
                      alert('Lookbook link copied to closet!');
                    }}
                    className="luxury-button-secondary text-xs py-2"
                  >
                    Share This Lookbook
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {OCCASIONS.map((o, i) => (
                  <motion.div 
                    key={o}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.1 }}
                    onClick={() => {
                      setOccasion(o);
                      updateUrl('generate');
                      generateRecommendation();
                    }}
                    className="luxury-card group cursor-pointer hover:border-luxury-gold/50 transition-all"
                  >
                    <div className="relative aspect-video overflow-hidden">
                      <img 
                        src={`https://picsum.photos/seed/${o}/800/450?blur=2`} 
                        alt={o} 
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                        referrerPolicy="no-referrer"
                      />
                      <div className="absolute inset-0 bg-black/40 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                        <h3 className="text-2xl font-serif text-white group-hover:scale-110 transition-transform">{o}</h3>
                      </div>
                    </div>
                    <div className="p-4 flex justify-between items-center">
                      <span className="text-[10px] text-gold-200/40 uppercase tracking-widest">Explore Collection</span>
                      <ChevronRight size={16} className="text-luxury-gold" />
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          ) : (
            <motion.div 
              key="favorites"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              <div className="flex justify-between items-end mb-8">
                <div>
                  <h2 className="text-4xl font-serif text-luxury-gold">Your Virtual Closet</h2>
                  <p className="text-gold-200/40 text-sm">A collection of your most exquisite saved looks.</p>
                </div>
              </div>

              {favorites.length === 0 ? (
                <div className="text-center py-20 luxury-card">
                  <Shirt className="mx-auto text-white/10 mb-4" size={48} />
                  <p className="text-white/40">Your closet is currently empty.</p>
                  <button 
                    onClick={() => updateUrl('generate')}
                    className="mt-4 text-luxury-gold hover:underline text-sm"
                  >
                    Start designing now
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                  {favorites.map(fav => (
                    <motion.div 
                      key={fav.id}
                      layout
                      className="luxury-card group"
                    >
                      <div className="relative aspect-[3/4]">
                        {fav.recommendation.imageUrl ? (
                          <img 
                            src={fav.recommendation.imageUrl} 
                            alt="Saved look" 
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-white/5 flex items-center justify-center">
                            <Camera className="text-white/10" />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-6">
                          <div className="flex justify-between items-center">
                            <button 
                              onClick={() => {
                                setRecommendation(fav.recommendation);
                                updateUrl('generate');
                              }}
                              className="text-luxury-gold text-sm font-medium flex items-center gap-1"
                            >
                              View Details <ChevronRight size={14} />
                            </button>
                            <button 
                              onClick={() => deleteFavorite(fav.id)}
                              className="p-2 bg-red-500/20 text-red-500 rounded-full hover:bg-red-500 hover:text-white transition-all"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                        <div className="absolute top-4 left-4">
                          <span className="px-3 py-1 bg-black/50 backdrop-blur-md rounded-full text-[10px] uppercase tracking-widest border border-white/10">
                            {fav.recommendation.occasion}
                          </span>
                        </div>
                      </div>
                      <div className="p-4">
                        <h3 className="font-serif text-lg truncate">{fav.recommendation.items.top} & {fav.recommendation.items.bottom}</h3>
                        <p className="text-[10px] text-white/30 uppercase mt-1">Saved {new Date(fav.savedAt).toLocaleDateString()}</p>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer Branding */}
      <footer className="mt-20 py-12 border-t border-white/5 text-center">
        <div className="flex items-center justify-center gap-2 text-gold-200/20 mb-4">
          <div className="h-px w-12 bg-white/10"></div>
          <Sparkles size={16} />
          <div className="h-px w-12 bg-white/10"></div>
        </div>
        <p className="text-[10px] tracking-[0.4em] text-gold-200/30 uppercase">Elegance Defined by Intelligence</p>
      </footer>
    </div>
  );
}
