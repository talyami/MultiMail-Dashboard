const https = require('https');

const API_KEY = process.env.N8N_API_KEY || "YOUR_API_KEY_HERE";
const N8N_URL = process.env.N8N_URL || "n8n.icreditdept.online";

const CLIENT_ID = process.env.GOOGLE_CLIENT_ID || "YOUR_GOOGLE_CLIENT_ID";
const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || "YOUR_GOOGLE_CLIENT_SECRET";

const accounts = [
    "talyami@gmail.com", "yamation@gmail.com", "yamtariq@gmail.com", "talyaminayifat@gmail.com",
    "raghadstores2@gmail.com", "raghadstores3@gmail.com", "raghadstores4@gmail.com", "tarafstores2@gmail.com",
    "thehandsomeness@gmail.com", "tyaminator@gmail.com", "iphonecar@gmail.com", "a1064448614@gmail.com",
    "talyamione@gmail.com", "talyamitwo@gmail.com", "talyamithree@gmail.com", "talyamifour@gmail.com",
    "talyamifive@gmail.com", "talyamiseven@gmail.com", "talyaminine@gmail.com", "talyamiten@gmail.com",
    "talyamieleven@gmail.com", "talyamitwelve@gmail.com", "talyamithirteen@gmail.com", "talyamifourteen@gmail.com",
    "talyamififteen@gmail.com", "talyamisixteen@gmail.com", "talyamiseventeen@gmail.com", "talyamieighteen@gmail.com",
    "talyaminineteen@gmail.com", "talyamitwenty@gmail.com", "talyamitwentyone@gmail.com", "talyamitwentytwo@gmail.com"
];

async function createCredential(email) {
    const data = JSON.stringify({
        name: email,
        type: "gmailOAuth2",
        data: {
            clientId: CLIENT_ID,
            clientSecret: CLIENT_SECRET,
            serverUrl: "",
            sendAdditionalBodyProperties: false,
            additionalBodyProperties: {}
        }
    });

    const options = {
        hostname: N8N_URL,
        path: '/api/v1/credentials',
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-N8N-API-KEY': API_KEY,
            'Content-Length': data.length
        }
    };

    return new Promise((resolve, reject) => {
        const req = https.request(options, (res) => {
            let body = '';
            res.on('data', d => body += d);
            res.on('end', () => {
                if (res.statusCode >= 200 && res.statusCode < 300) {
                    console.log(`✅ Created credential for: ${email}`);
                    resolve(body);
                } else {
                    console.error(`❌ Failed for ${email}: ${res.statusCode} ${body}`);
                    resolve(null);
                }
            });
        });
        req.on('error', reject);
        req.write(data);
        req.end();
    });
}

async function main() {
    if (CLIENT_ID === "YOUR_GOOGLE_CLIENT_ID") {
        console.error("⚠️ Please update CLIENT_ID and CLIENT_SECRET in the script first!");
        return;
    }
    for (const email of accounts) {
        await createCredential(email);
        await new Promise(r => setTimeout(r, 500));
    }
}

main();
