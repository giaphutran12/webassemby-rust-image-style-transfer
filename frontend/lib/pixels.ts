interface PixelCore {
  memory: WebAssembly.Memory;
  reserve(bytes: number): number;
  release(at: number, bytes: number): void;
  photo_to_tensor(photo: number, pixels: number, tensor: number): void;
  tensor_to_picture(tensor: number, pixels: number, picture: number): void;
}

let core: Promise<PixelCore> | null = null;

/** The compiled rust-backend. A failed load is forgotten, so the next try starts fresh. */
export function loadPixelCore(): Promise<PixelCore> {
  core ??= fetch("/image_style_transfer.wasm")
    .then((res) => {
      if (!res.ok) throw new Error(`the Rust module answered ${res.status}`);
      return res.arrayBuffer();
    })
    .then((bytes) => WebAssembly.instantiate(bytes))
    .then(({ instance }) => instance.exports as unknown as PixelCore)
    .catch((err) => {
      core = null;
      throw err;
    });
  return core;
}

/** Hands Rust one buffer and gives back what it wrote into another. */
function convert(
  rust: PixelCore,
  input: ArrayBufferView,
  outBytes: number,
  work: (from: number, to: number) => void
): ArrayBuffer {
  const from = rust.reserve(input.byteLength);
  const to = rust.reserve(outBytes);
  try {
    new Uint8Array(rust.memory.buffer).set(
      new Uint8Array(input.buffer, input.byteOffset, input.byteLength),
      from
    );
    work(from, to);
    return rust.memory.buffer.slice(to, to + outBytes);
  } finally {
    rust.release(from, input.byteLength);
    rust.release(to, outBytes);
  }
}

/** Red, green and blue planes of floats from 0 to 255: what the style models were trained on. */
export async function photoToTensor(photo: ImageData): Promise<Float32Array> {
  const rust = await loadPixelCore();
  const pixels = photo.width * photo.height;
  return new Float32Array(
    convert(rust, photo.data, pixels * 3 * 4, (from, to) =>
      rust.photo_to_tensor(from, pixels, to)
    )
  );
}

export async function tensorToPicture(
  tensor: Float32Array,
  width: number,
  height: number
): Promise<ImageData> {
  const rust = await loadPixelCore();
  const pixels = width * height;
  const rgba = convert(rust, tensor, pixels * 4, (from, to) =>
    rust.tensor_to_picture(from, pixels, to)
  );
  return new ImageData(new Uint8ClampedArray(rgba), width, height);
}
