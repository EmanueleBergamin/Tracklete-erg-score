chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "fetchConcept2Data") {
        const { concept2Id, concept2UserId } = request;
        
        // Use the official CSV export link!
        const url = `https://log.concept2.com/profile/${concept2UserId}/log/${concept2Id}/export/csv`;

        fetch(url, { credentials: 'include' })
            .then(response => {
                if (!response.ok) {
                    throw new Error(`Concept2 responded with status: ${response.status}`);
                }
                return response.text(); // CSV is raw text, not JSON
            })
            .then(csvText => sendResponse({ success: true, data: csvText }))
            .catch(error => sendResponse({ success: false, error: error.message }));

        return true; 
    }
});