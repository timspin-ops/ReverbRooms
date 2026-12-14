class RecorderProcessor extends AudioWorkletProcessor {
  process(inputs) {
    const input = inputs[0];
    if (input && input[0] && input[0].length > 0) {
      // Copy slice before posting so buffer transfer is safe
      this.port.postMessage(new Float32Array(input[0]));
    }
    return true;
  }
}

registerProcessor('recorder-processor', RecorderProcessor);

class StereoRecorderProcessor extends AudioWorkletProcessor {
  process(inputs) {
    const input = inputs[0];
    if (input && input[0] && input[0].length > 0) {
      const left = new Float32Array(input[0]);
      const right = new Float32Array(input[1] || input[0]);
      this.port.postMessage({ left, right });
    }
    return true;
  }
}

registerProcessor('stereo-recorder-processor', StereoRecorderProcessor);
