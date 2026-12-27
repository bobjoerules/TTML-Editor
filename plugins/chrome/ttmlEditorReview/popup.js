const DEFAULT_PORT = 45821;
const portInput = document.getElementById("port");
const saveBtn = document.getElementById("save");
const dot = document.getElementById("dot");
const statusText = document.getElementById("statusText");

async function checkHealth(port) {
	dot.className = "dot";
	statusText.textContent = "Checking connection…";
	const res = await chrome.runtime.sendMessage({
		type: "CHECK_BRIDGE_HEALTH",
		port,
	});
	if (res?.ok) {
		dot.className = "dot ok";
		statusText.textContent = `Connected on 127.0.0.1:${res.port}`;
	} else {
		dot.className = "dot err";
		statusText.textContent = `TTML Editor not reachable on :${port}`;
	}
}

async function init() {
	const { bridgePort } = await chrome.storage.sync.get({
		bridgePort: DEFAULT_PORT,
	});
	portInput.value = String(bridgePort || DEFAULT_PORT);
	await checkHealth(Number(bridgePort) || DEFAULT_PORT);
}

saveBtn.addEventListener("click", async () => {
	const parsed = Number(portInput.value);
	const port =
		Number.isFinite(parsed) && parsed > 0 && parsed <= 65535
			? parsed
			: DEFAULT_PORT;
	portInput.value = String(port);
	await chrome.storage.sync.set({ bridgePort: port });
	await checkHealth(port);
});

void init();
