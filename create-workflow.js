const https = require('https');

// Use environment variables for security
const API_KEY = process.env.N8N_API_KEY || "YOUR_API_KEY_HERE";
const N8N_URL = process.env.N8N_URL || "n8n.icreditdept.online";

const accountsList = [
    "talyami@gmail.com", "yamation@gmail.com", "yamtariq@gmail.com", "talyaminayifat@gmail.com",
    "raghadstores2@gmail.com", "raghadstores3@gmail.com", "raghadstores4@gmail.com", "tarafstores2@gmail.com",
    "thehandsomeness@gmail.com", "tyaminator@gmail.com", "iphonecar@gmail.com", "a1064448614@gmail.com",
    "talyamione@gmail.com", "talyamitwo@gmail.com", "talyamithree@gmail.com", "talyamifour@gmail.com",
    "talyamifive@gmail.com", "talyamiseven@gmail.com", "talyamieight@gmail.com", "talyaminine@gmail.com",
    "talyamiten@gmail.com", "talyamieleven@gmail.com", "talyamitwelve@gmail.com", "talyamithirteen@gmail.com",
    "talyamifourteen@gmail.com", "talyamififteen@gmail.com", "talyamisixteen@gmail.com", "talyamiseventeen@gmail.com",
    "talyamieighteen@gmail.com", "talyaminineteen@gmail.com", "talyamitwenty@gmail.com", "talyamitwentyone@gmail.com",
    "talyamitwentytwo@gmail.com"
];

async function apiRequest(path, method = 'GET', body = null) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: N8N_URL,
            path: path,
            method: method,
            headers: {
                'X-N8N-API-KEY': API_KEY,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            }
        };

        if (body) options.headers['Content-Length'] = Buffer.byteLength(body);

        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                if (res.statusCode >= 200 && res.statusCode < 300) {
                    resolve(JSON.parse(data));
                } else {
                    reject(`HTTP ${res.statusCode}: ${data}`);
                }
            });
        });
        req.on('error', reject);
        if (body) req.write(body);
        req.end();
    });
}

async function getAllCredentials() {
    let creds = [];
    let cursor = null;
    do {
        const path = `/api/v1/credentials?limit=100${cursor ? '&cursor=' + cursor : ''}`;
        const res = await apiRequest(path);
        creds = creds.concat(res.data);
        cursor = res.nextCursor;
    } while (cursor);
    return creds;
}

async function deleteOldWorkflows() {
    const allWorkflows = await apiRequest('/api/v1/workflows?limit=250');
    const wfList = allWorkflows.data || allWorkflows;
    const workflows = Array.isArray(wfList) ? wfList : (wfList.workflows || wfList);
    const oldMultiMails = workflows.filter(w => w.name === "MultiMail Fetcher");
    for (const wf of oldMultiMails) {
        try {
            await apiRequest(`/api/v1/workflows/${wf.id}`, 'DELETE');
            console.log(`🗑️  Deleted old workflow: ${wf.id}`);
        } catch (e) {
            console.warn(`Could not delete ${wf.id}:`, e);
        }
    }
}

async function buildAndDeployWorkflow() {
    console.log("Cleaning up old MultiMail Fetcher workflows...");
    await deleteOldWorkflows();

    console.log("Fetching credentials...");
    const creds = await getAllCredentials();
    
    const credMap = {};
    for (const email of accountsList) {
        let c = creds.find(cr => cr.type === "gmailOAuth2" && cr.name === email);
        if (!c) {
             c = creds.find(cr => cr.type === "gmailOAuth2" && cr.name.includes(email.split('@')[0]));
        }
        if (c) {
            credMap[email] = { id: c.id, name: c.name };
        } else {
            console.warn(`⚠️  No credential found for ${email}`);
        }
    }

    const nodes = [];
    const connections = {};

    nodes.push({
        "id": "webhook-node",
        "name": "Webhook",
        "type": "n8n-nodes-base.webhook",
        "typeVersion": 2.1,
        "position": [0, 0],
        "webhookId": "multimail-fetch-webhook-id",
        "parameters": {
            "httpMethod": "POST",
            "path": "emails",
            "responseMode": "responseNode",
            "options": {}
        }
    });

    const rules = [];
    connections["Webhook"] = { "main": [[{ "node": "Switch", "type": "main", "index": 0 }]] };
    connections["Switch"] = { "main": [] };

    for (let i = 0; i < accountsList.length; i++) {
        rules.push({
            "conditions": {
                "options": { "caseSensitive": true, "leftValue": "", "typeValidation": "strict", "version": 2 },
                "conditions": [{
                    "id": `rule-${i}`,
                    "leftValue": `={{ $json.body.account }}`,
                    "rightValue": accountsList[i],
                    "operator": { "type": "string", "operation": "equals" }
                }],
                "combinator": "and"
            },
            "renameOutput": true,
            "outputKey": accountsList[i].split('@')[0]
        });
        connections["Switch"].main.push([]);
    }

    nodes.push({
        "id": "switch-node",
        "name": "Switch",
        "type": "n8n-nodes-base.switch",
        "typeVersion": 3.2,
        "position": [220, 0],
        "parameters": {
            "rules": { "values": rules },
            "options": { "fallbackOutput": "none" }
        }
    });

    nodes.push({
        "id": "format-node",
        "name": "Format Output",
        "type": "n8n-nodes-base.code",
        "typeVersion": 2,
        "position": [700, 0],
        "parameters": {
            "jsCode": [
                "const results = [];",
                "for (const item of $input.all()) {",
                "    const msg = item.json;",
                "    let fromStr = msg.From || msg.from || '';",
                "    if (typeof msg.from === 'object' && msg.from && msg.from.text) fromStr = msg.from.text;",
                "    let toStr = msg.To || '';",
                "    if (typeof msg.to === 'object' && msg.to && msg.to.text) toStr = msg.to.text;",
                "    let subjectStr = msg.Subject || msg.subject || '(No Subject)';",
                "    let bodyStr = msg.html || msg.textHtml || msg.textPlain || msg.text || msg.snippet || '';",
                "    let isHtml = !!(msg.html || msg.textHtml);",
                "    results.push({",
                "        json: {",
                "            id: msg.id || msg.messageId || '',",
                "            from: fromStr,",
                "            to: toStr,",
                "            subject: subjectStr,",
                "            snippet: msg.snippet || '',",
                "            body: bodyStr,",
                "            date: msg.internalDate ? new Date(parseInt(msg.internalDate)).toISOString() : new Date().toISOString(),",
                "            isHtml: isHtml",
                "        }",
                "    });",
                "}",
                "return results;"
            ].join(\"\n\")
        }
    });

    connections["Format Output"] = { "main": [[{ "node": "Respond to Webhook", "type": "main", "index": 0 }]] };

    nodes.push({
        "id": "respond-node",
        "name": "Respond to Webhook",
        "type": "n8n-nodes-base.respondToWebhook",
        "typeVersion": 1.5,
        "position": [920, 0],
        "parameters": {
            "respondWith": "allIncomingItems",
            "options": {}
        }
    });

    let yPos = -2400;
    for (let i = 0; i < accountsList.length; i++) {
        const email = accountsList[i];
        const cred = credMap[email];
        const nodeName = email.split('@')[0];
        
        if (cred) {
            nodes.push({
                "id": `gmail-${i}`,
                "name": nodeName,
                "type": "n8n-nodes-base.gmail",
                "typeVersion": 2.1,
                "position": [460, yPos],
                "credentials": { "gmailOAuth2": { "id": cred.id, "name": cred.name } },
                "parameters": {
                    "operation": "getAll",
                    "returnAll": false,
                    "limit": 10,
                    "simple": false,
                    "filters": {},
                    "options": {}
                },
                "continueOnFail": true
            });
            connections["Switch"].main[i].push({ "node": nodeName, "type": "main", "index": 0 });
            connections[nodeName] = { "main": [[{ "node": "Format Output", "type": "main", "index": 0 }]] };
        }
        yPos += 150;
    }

    const workflowData = {
        "name": "MultiMail Fetcher",
        "nodes": nodes,
        "connections": connections,
        "settings": { "executionOrder": "v1" }
    };

    console.log("Deploying workflow to n8n...");
    try {
        const response = await apiRequest('/api/v1/workflows', 'POST', JSON.stringify(workflowData));
        console.log(`✅ Created workflow ID: ${response.id}`);
        await apiRequest(`/api/v1/workflows/${response.id}/activate`, 'POST');
        console.log(`✅ Workflow activated!`);
    } catch (e) {
        console.error(\"❌ Failed to create workflow:\", e);
    }
}

buildAndDeployWorkflow();
