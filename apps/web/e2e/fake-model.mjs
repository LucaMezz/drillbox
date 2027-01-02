// A stand-in for an OpenAI-compatible model: it asks to change the theme, then
// says it is done. The tests need no real model.
import { createServer } from "node:http";

const change = {
	content: "Here is the change.",
	tool_calls: [
		{
			id: "call-theme",
			type: "function",
			function: {
				name: "update_preferences",
				arguments: JSON.stringify({ theme: "light" }),
			},
		},
	],
};

createServer((request, response) => {
	let body = "";
	request.on("data", (chunk) => {
		body += chunk;
	});
	request.on("end", () => {
		const last = body ? JSON.parse(body).messages.at(-1) : undefined;
		const message = last?.role === "tool" ? { content: "Done." } : change;
		response.writeHead(200, { "content-type": "application/json" });
		response.end(JSON.stringify({ choices: [{ message }] }));
	});
}).listen(3102);
