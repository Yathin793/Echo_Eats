import React, { useState, useEffect, useCallback, useContext } from 'react';
import 'regenerator-runtime/runtime';
import { useNavigate } from 'react-router-dom';
import SpeechRecognition, { useSpeechRecognition } from 'react-speech-recognition';
import { GlobalStateContext } from '../context/GlobalStateContext';
import './CSS/Voice.css';

const VoiceAssistant = () => {
  const { setTogg, Togg, foodData, updateQuantity, logout } = useContext(GlobalStateContext);
  const navigate = useNavigate();
  const [assistantResponse, setAssistantResponse] = useState('How can I help you?');
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const {
    transcript,
    listening,
    resetTranscript,
    browserSupportsSpeechRecognition
  } = useSpeechRecognition();

  const speakResponse = useCallback((text) => {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    window.speechSynthesis.speak(utterance);
  }, []);

  const handleCommand = useCallback(async (aiData) => {
    const { command, page, category, item_id, quantity, response } = aiData;
    
    if (response) {
      setAssistantResponse(response);
      speakResponse(response);
    }

    switch (command) {
      case 'NAVIGATE':
        if (page === 'checkout') {
          navigate('/cart#payment-modal');
        } else if (page === 'menu' || page === 'items') {
          navigate('/#items');
        } else if (page) {
          navigate(page === 'home' ? '/' : `/${page}`);
        }
        break;

      case 'ORDER':
        if (item_id) {
          const item = foodData.find(f => f.FoodID === parseInt(item_id));
          if (item) {
            await updateQuantity(item.FoodID, quantity || 1);
            setStatusMessage(`Added ${quantity || 1} ${item.FoodName} to cart`);
            setTimeout(() => setStatusMessage(''), 3000);
          } else {
            const errorMsg = 'Item not found in our menu.';
            setAssistantResponse(errorMsg);
            speakResponse(errorMsg);
          }
        }
        break;

      case 'REMOVE':
        if (item_id) {
          const item = foodData.find(f => f.FoodID === parseInt(item_id));
          if (item && item.Quantity > 0) {
            const removeQty = Math.min(item.Quantity, quantity || 1);
            await updateQuantity(item.FoodID, -removeQty);
            setStatusMessage(`Removed ${removeQty} ${item.FoodName} from cart`);
            setTimeout(() => setStatusMessage(''), 3000);
          }
        }
        break;

      case 'FILTER':
        if (category) {
          // You might need a filter state in GlobalStateContext to make this work
          // For now, we navigate to home to show items
          navigate('/');
        }
        break;

      case 'LOGOUT':
        await logout();
        break;

      default:
        break;
    }
  }, [navigate, foodData, updateQuantity, logout, speakResponse]);

  const GROQ_API_KEY = import.meta.env.VITE_GROQ_API_KEY || '';

  const food_list = `
    - Margherita Pizza (₹199) - Pizza
    - Farmhouse Pizza (₹249) - Pizza
    - Pepperoni Pizza (₹299) - Pizza
    - Veggie Burger (₹129) - Burger
    - Chicken Burger (₹179) - Burger
    - Cheese Burger (₹149) - Burger
    - Chicken Biryani (₹299) - Main Course
    - North Indian Thali (₹349) - Main Course
    - Masala Dosa (₹89) - Snacks
    - Obbattu (₹49) - Dessert
    - Vangi Bath (₹79) - Main Course
  `;

  const processTranscript = useCallback(async (text) => {
    if (!text) return;
    setIsProcessing(true);
    setStatusMessage('Thinking...');

    const prompt = `
You are a food ordering assistant for EchoEats. The user said: "${text}"

IMPORTANT RULES:
1. The user may say multiple things in one sentence
2. You MUST respond to LAST command you detect
3. IGNORE all other previous commands
4. Do NOT mention or acknowledge any other commands in your response

Available food items in our database:
${food_list}

Available pages/routes in our app:
- Home page (path: "home" or "/")
- About page (path: "about")
- Login page (path: "login")
- Cart page (path: "cart")
- Checkout page with payment modal (path: "checkout" or "cart#payment-modal")
- Orders page (path: "orders")
- Menu/Items section (path: "menu" or "#items")

Based on the user's voice input, respond with ONE of these command types as JSON:

1. FILTER: {"command": "FILTER", "category": "Pizza|Burger|Main Course|Snacks|Dessert", "response": "Showing you all pizzas"}
2. NAVIGATE: {"command": "NAVIGATE", "page": "home|about|login|cart|checkout|orders|menu|items", "response": "Taking you to the home page"}
3. LOGOUT: {"command": "LOGOUT", "response": "Logging you out"}
4. ORDER: {"command": "ORDER", "item_id": number, "quantity": number, "response": "Added to cart"}
5. REMOVE: {"command": "REMOVE", "item_id": number, "quantity": number, "response": "Removed from cart"}
6. UNKNOWN: {"command": "UNKNOWN", "response": "I didn't understand. Please repeat."}

For ORDER and REMOVE, match the item to the closest FoodID:
1: Margherita Pizza, 2: Farmhouse Pizza, 3: Pepperoni Pizza, 4: Veggie Burger, 5: Chicken Burger, 
6: Cheese Burger, 7: Chicken Biryani, 8: North Indian Thali, 9: Masala Dosa, 10: Obbattu, 11: Vangi Bath

Return ONLY the JSON object.
`;

    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${GROQ_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile',
          messages: [
            { role: 'system', content: 'You are a helpful food ordering assistant. Always respond with valid JSON only.' },
            { role: 'user', content: prompt }
          ],
          temperature: 0.1,
          response_format: { type: 'json_object' }
        }),
      });

      if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`Groq API error ${res.status}: ${errBody}`);
      }

      const data = await res.json();
      const aiResponse = JSON.parse(data.choices[0].message.content);

      if (aiResponse) {
        await handleCommand(aiResponse);
      } else {
        throw new Error('No AI response');
      }
    } catch (error) {
      console.error("Voice Fetch Error:", error);
      const errorMsg = 'Sorry, I had trouble processing that. Please try again.';
      setAssistantResponse(errorMsg);
      speakResponse(errorMsg);
    } finally {
      setIsProcessing(false);
      setStatusMessage('');
      resetTranscript();
    }
  }, [handleCommand, speakResponse, resetTranscript]);

  useEffect(() => {
    if (!listening && transcript) {
      processTranscript(transcript);
    }
  }, [listening, transcript, processTranscript]);

  if (!browserSupportsSpeechRecognition) {
    return null;
  }

  const startAssistant = async () => {
    try {
      // Clear any existing speech
      window.speechSynthesis?.cancel();
      resetTranscript();
      setAssistantResponse('Listening...');
      
      // Attempt to start listening
      await SpeechRecognition.startListening({ 
        continuous: false, 
        language: 'en-IN' 
      });
    } catch (err) {
      console.error("Mic Error:", err);
      setAssistantResponse("Microphone access denied or not available. Please check settings.");
      speakResponse("Microphone access denied. Please allow microphone access.");
    }
  };

  if (!Togg) {
    return (
      <div className="voice-assistant-floating">
        <button className="floating-voice-button" onClick={() => setTogg(true)} title="Open Voice Assistant">
          <span className="mic-icon">🎤</span>
        </button>
      </div>
    );
  }

  return (
    <div className="voice-assistant-overlay">
      <div className="voice-assistant-card">
        <button className="close-assistant" onClick={() => setTogg(false)}>×</button>
        <div className="assistant-header">
          <div className={`mic-status ${listening ? 'listening' : ''}`}>
             {listening ? '🔵' : '⚪'}
          </div>
          <h3>Voice Assistant</h3>
        </div>
        
        <div className="assistant-display">
          <p className="transcript-text">{transcript || 'Say something like "Order 2 Pizza"'}</p>
          <div className="response-box">
             <p className="response-text">{assistantResponse}</p>
          </div>
          {statusMessage && <div className="status-toast">{statusMessage}</div>}
        </div>

        <button 
          className={`action-button ${listening ? 'listening' : ''}`} 
          onClick={listening ? SpeechRecognition.stopListening : startAssistant}
          disabled={isProcessing}
        >
          {isProcessing ? 'Processing...' : (listening ? 'Stop Listening' : 'Tap to Speak')}
        </button>
      </div>
    </div>
  );
};

export default VoiceAssistant;
