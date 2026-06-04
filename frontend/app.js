const localVideo = document.getElementById("localVideo");
const remoteVideo = document.getElementById("remoteVideo");

let localStream;
let peerConnection;
let micEnabled = true;
let cameraEnabled = true;

const socket = new WebSocket("ws://localhost:8080/chat");

const servers = {
  iceServers: [
    {
      urls: "stun:stun.l.google.com:19302"
    }
  ]
};

// Start Camera
async function startCamera() {

  localStream = await navigator.mediaDevices.getUserMedia({
    video: true,
    audio: true
  });

  localVideo.srcObject = localStream;
  localVideo.muted = true;
}

// Start Call
async function startCall() {

    if (!localStream) {
    alert("Start camera first");
    return;
  }

  createPeerConnection();

  localStream.getTracks().forEach(track => {
    peerConnection.addTrack(track, localStream);
  });

  const offer = await peerConnection.createOffer();

  await peerConnection.setLocalDescription(offer);

  socket.send(JSON.stringify({
    type: "offer",
    offer: offer
  }));
}

// Mute Functon
function toggleMic() {

  if (!localStream) {
    alert("Start camera first");
    return;
  }

  const audioTrack =
    localStream.getAudioTracks()[0];

  micEnabled = !micEnabled;

  audioTrack.enabled = micEnabled;
}

//Camera Toggle
function toggleCamera() {

  if (!localStream) {
    alert("Start camera first");
    return;
  }

  const videoTrack =
    localStream.getVideoTracks()[0];

  cameraEnabled = !cameraEnabled;

  videoTrack.enabled = cameraEnabled;
}

//Leave Call
function leaveCall() {

  if (peerConnection) {
    peerConnection.close();
  }

  if (localStream) {

    localStream.getTracks().forEach(track => {
      track.stop();
    });
  }

  localVideo.srcObject = null;
  remoteVideo.srcObject = null;

  localStream = null;
  peerConnection = null;

  micEnabled = true;
  cameraEnabled = true;
}

//Chat System
function sendMessage() {

  const input =
    document.getElementById("msgInput");

  if (!input.value.trim()) {
    return;
  }

  socket.send(JSON.stringify({
    type: "chat",
    message: input.value
  }));

  input.value = "";
}



// Create Peer Connection
function createPeerConnection() {

  peerConnection = new RTCPeerConnection(servers);

  peerConnection.ontrack = event => {
    remoteVideo.srcObject = event.streams[0];
  };

  peerConnection.onicecandidate = event => {

    if (event.candidate) {

      socket.send(JSON.stringify({
        type: "candidate",
        candidate: event.candidate
      }));
    }
  };
}

// Receive Messages
socket.onmessage = async event => {

  const data = JSON.parse(event.data);

  //Chat
  if (data.type === "chat") {

  const chatBox =
    document.getElementById("chatBox");

  chatBox.innerHTML +=
    `<p>${data.message}</p>`;

  return;
}

  // OFFER
  if (data.type === "offer") {

     if (!localStream) {
    alert("Start camera before joining call");
    return;
  }
    
    createPeerConnection();

    localStream.getTracks().forEach(track => {
      peerConnection.addTrack(track, localStream);
    });

    await peerConnection.setRemoteDescription(
        new RTCSessionDescription(data.offer)
    );

    const answer = await peerConnection.createAnswer();

    await peerConnection.setLocalDescription(answer);

    socket.send(JSON.stringify({
      type: "answer",
      answer: answer
    }));
  }

  // ANSWER
  else if (data.type === "answer") {

    await peerConnection.setRemoteDescription(
        new RTCSessionDescription(data.answer)
    );
  }

  // ICE CANDIDATE
  else if (data.type === "candidate") {

    if (peerConnection) {

      await peerConnection.addIceCandidate(
          new RTCIceCandidate(data.candidate)
      );
    }
  }
};