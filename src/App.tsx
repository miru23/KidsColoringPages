import React, { useState } from 'react';
import { GoogleGenAI, Type } from '@google/genai';
import { Wand2, Printer, Download, Sparkles, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export default function App() {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState('');
  const [result, setResult] = useState<{ response: string; imageUrl: string } | null>(null);
  const [error, setError] = useState('');

  const handleGenerate = async () => {
    if (!input.trim()) return;
    
    setLoading(true);
    setError('');
    setResult(null);
    
    try {
      setLoadingStep('Thinking of a fun idea...');
      
      const textResponse = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `A child has requested a coloring page of: "${input}".
You are "The Magic Coloring Assistant," a friendly and creative AI for children (ages 3-8).
1. Write a short, excited response to the child.
2. Create a vivid, descriptive prompt for an image generator based on their request. If the request is vague, add creative, fun, G-rated details.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              excitedResponse: { type: Type.STRING },
              refinedPrompt: { type: Type.STRING }
            },
            required: ["excitedResponse", "refinedPrompt"]
          }
        }
      });

      const parsed = JSON.parse(textResponse.text || '{}');
      const { excitedResponse, refinedPrompt } = parsed;

      if (!excitedResponse || !refinedPrompt) {
        throw new Error("Oops! My magic wand fizzled. Let's try again!");
      }

      setLoadingStep('Drawing your picture...');

      const finalImagePrompt = `${refinedPrompt}. Style: Pure black and white line art, thick bold black outlines, high contrast. Format: No shading, no gradients, no colors, no gray areas. Large open spaces for coloring. Background: Solid white background with no clutter.`;

      const imageResponse = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: finalImagePrompt,
        config: {
          imageConfig: {
            aspectRatio: "3:4",
          }
        }
      });

      let base64Image = '';
      const parts = imageResponse.candidates?.[0]?.content?.parts || [];
      for (const part of parts) {
        if (part.inlineData) {
          base64Image = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
          break;
        }
      }

      if (!base64Image) {
        throw new Error("I couldn't draw that right now. Can we try something else?");
      }

      setResult({
        response: excitedResponse,
        imageUrl: base64Image
      });

    } catch (err: any) {
      console.error(err);
      setError(err.message || "Something went wrong with my magic! Please try again.");
    } finally {
      setLoading(false);
      setLoadingStep('');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownload = () => {
    if (!result?.imageUrl) return;
    const a = document.createElement('a');
    a.href = result.imageUrl;
    a.download = `coloring-page-${input.replace(/[^a-z0-9]/gi, '-').toLowerCase() || 'magic'}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="min-h-screen bg-sky-50 font-sans selection:bg-sky-200">
      {/* Print styles */}
      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          body { background: white; margin: 0; padding: 0; }
          .no-print { display: none !important; }
          .print-only { display: block !important; }
          .print-container { 
            width: 100vw; 
            height: 100vh; 
            display: flex; 
            align-items: center; 
            justify-content: center;
          }
          .print-image {
            max-width: 100%;
            max-height: 100%;
            object-fit: contain;
          }
          @page {
            margin: 0.5cm;
          }
        }
      `}} />

      <main className="max-w-4xl mx-auto px-4 py-8 md:py-12 no-print">
        <div className="text-center mb-10">
          <motion.div 
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", bounce: 0.5 }}
            className="inline-flex items-center justify-center p-4 bg-white rounded-full shadow-sm mb-4"
          >
            <Sparkles className="w-10 h-10 text-amber-400" />
          </motion.div>
          <h1 className="text-4xl md:text-5xl font-black text-slate-800 tracking-tight mb-4 font-display">
            The Magic Coloring Assistant
          </h1>
          <p className="text-lg md:text-xl text-slate-600 font-medium max-w-2xl mx-auto">
            Tell me what you want to color, and I'll draw it for you!
          </p>
        </div>

        <div className="bg-white rounded-3xl shadow-xl p-6 md:p-8 mb-8 border-4 border-sky-100">
          <div className="flex flex-col md:flex-row gap-4">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleGenerate()}
              placeholder="e.g., A happy dinosaur eating pizza..."
              className="flex-1 text-lg md:text-xl px-6 py-4 rounded-2xl bg-slate-50 border-2 border-slate-200 focus:border-sky-400 focus:ring-4 focus:ring-sky-100 transition-all outline-none placeholder:text-slate-400"
              disabled={loading}
            />
            <button
              onClick={handleGenerate}
              disabled={loading || !input.trim()}
              className="px-8 py-4 bg-sky-500 hover:bg-sky-600 active:bg-sky-700 text-white rounded-2xl font-bold text-lg md:text-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg shadow-sky-200"
            >
              {loading ? (
                <Loader2 className="w-6 h-6 animate-spin" />
              ) : (
                <Wand2 className="w-6 h-6" />
              )}
              <span>Draw it!</span>
            </button>
          </div>
          
          {error && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-4 p-4 bg-red-50 text-red-600 rounded-xl font-medium text-center"
            >
              {error}
            </motion.div>
          )}
        </div>

        <AnimatePresence mode="wait">
          {loading && (
            <motion.div
              key="loading"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="flex flex-col items-center justify-center py-12"
            >
              <div className="relative w-24 h-24 mb-6">
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                  className="absolute inset-0 border-8 border-sky-100 border-t-sky-500 rounded-full"
                />
                <Sparkles className="absolute inset-0 m-auto w-8 h-8 text-amber-400 animate-pulse" />
              </div>
              <h3 className="text-2xl font-bold text-slate-700">{loadingStep}</h3>
            </motion.div>
          )}

          {result && !loading && (
            <motion.div
              key="result"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-8"
            >
              <div className="bg-amber-50 border-2 border-amber-200 rounded-3xl p-6 md:p-8 relative">
                <div className="absolute -top-4 -left-4 w-12 h-12 bg-white rounded-full flex items-center justify-center shadow-sm border-2 border-amber-200">
                  <Sparkles className="w-6 h-6 text-amber-400" />
                </div>
                <p className="text-xl md:text-2xl text-slate-800 font-medium leading-relaxed pl-4 font-display">
                  "{result.response}"
                </p>
              </div>

              <div className="bg-white rounded-3xl shadow-xl p-4 md:p-8 border-4 border-slate-100">
                <div className="aspect-[3/4] w-full max-w-2xl mx-auto bg-slate-50 rounded-2xl overflow-hidden border-2 border-slate-200 mb-8 relative">
                  <img 
                    src={result.imageUrl} 
                    alt="Your coloring page"
                    className="w-full h-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>

                <div className="flex flex-col sm:flex-row gap-4 justify-center max-w-md mx-auto">
                  <button
                    onClick={handlePrint}
                    className="flex-1 px-6 py-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl font-bold text-lg transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-200"
                  >
                    <Printer className="w-6 h-6" />
                    Print
                  </button>
                  <button
                    onClick={handleDownload}
                    className="flex-1 px-6 py-4 bg-indigo-500 hover:bg-indigo-600 text-white rounded-2xl font-bold text-lg transition-all flex items-center justify-center gap-2 shadow-lg shadow-indigo-200"
                  >
                    <Download className="w-6 h-6" />
                    Download
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Print-only container */}
      {result && (
        <div className="hidden print-only print-container">
          <img 
            src={result.imageUrl} 
            alt="Coloring Page" 
            className="print-image"
            referrerPolicy="no-referrer"
          />
        </div>
      )}
    </div>
  );
}
