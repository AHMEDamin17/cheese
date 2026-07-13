const http = require('http');

const BACKEND_URL = 'http://localhost:3000';
const USER_ID = 'test-user-123';

async function measureLatency(name, endpoint, body) {
    console.log(`\n--- Testing: ${name} ---`);
    const startTime = Date.now();
    
    try {
        const response = await fetch(`${BACKEND_URL}${endpoint}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'user-id': USER_ID
            },
            body: JSON.stringify(body)
        });
        
        const endTime = Date.now();
        const durationSec = ((endTime - startTime) / 1000).toFixed(2);
        
        if (!response.ok) {
            const text = await response.text();
            console.error(`❌ FAILED in ${durationSec}s. Status: ${response.status}. Msg: ${text}`);
            return;
        }
        
        const data = await response.json();
        console.log(`✅ SUCCESS in ${durationSec}s`);
        
        // Log brief output snippet
        if (data && data.data) {
             const preview = JSON.stringify(data.data).substring(0, 100) + '...';
             console.log(`   Data Preview: ${preview}`);
        }
        
    } catch (e) {
         console.error(`❌ ERROR: ${e.message}`);
    }
}

async function runTests() {
    console.log("🚀 Starting WordPecker AI Latency PoC Test...\n");
    console.log("Goal: Validate if 'Result Seconds' meet the strict criteria defined in the Blueprint.\n");
    
    // 1. Test Context Generation
    await measureLatency(
        "Context Generation (/api/learn/generate-context) - Goal: < 2s",
        "/api/learn/generate-context",
        {
            topic: "Exploring the deep ocean",
            difficulty: "intermediate",
            language: "Spanish"
        }
    );
    
    // 2. Test Image Practice Generation
    await measureLatency(
        "Image Generation (/api/describe/start) - Goal: < 8s",
        "/api/describe/start",
        {
            topic: "A futuristic cyberpunk city",
            language: "Spanish"
        }
    );
    
    // 3. Test Voice Chat Turn
    await measureLatency(
        "Voice Chat Turn (/api/voice/chat) - Goal: < 3s",
        "/api/voice/chat",
        {
            message: "Hola, me llamo Ahmed. ¿Puedes enseñarme palabras nuevas?",
            history: [],
            context: {
                listName: "General Chat",
                userLanguages: { baseLanguage: "English", targetLanguage: "Spanish" }
            }
        }
    );

    console.log("\n🏁 Latency Test Complete.");
}

runTests();
