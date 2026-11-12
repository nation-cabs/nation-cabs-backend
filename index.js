import ngrok from "@ngrok/ngrok";

async function forwardToApp() {
  const forwarder = await ngrok.forward({
    addr: "localhost:8085",
    authtoken_from_env: true,
    domain: "epiphany-affair-outer.ngrok-free.dev",
    AUTHTOKEN: process.env.NGROK_AUTHTOKEN
  });
  console.log(`Available at: ${forwarder.url()}`);
}

forwardToApp();
