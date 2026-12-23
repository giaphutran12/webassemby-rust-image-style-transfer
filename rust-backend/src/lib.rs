//! The pixel work on both sides of a style model.
//!
//! A photo is one row of red, green, blue, alpha bytes per pixel. The models want
//! every red value, then every green, then every blue, as floats from 0 to 255.

use std::alloc::{alloc, dealloc, Layout};

const ALIGN: usize = 16;

fn layout(bytes: usize) -> Layout {
    Layout::from_size_align(bytes.max(1), ALIGN).expect("a buffer size that fits in memory")
}

#[no_mangle]
pub extern "C" fn reserve(bytes: usize) -> *mut u8 {
    unsafe { alloc(layout(bytes)) }
}

/// # Safety
/// `buffer` must come from `reserve` with the same `bytes`.
#[no_mangle]
pub unsafe extern "C" fn release(buffer: *mut u8, bytes: usize) {
    dealloc(buffer, layout(bytes));
}

/// # Safety
/// `photo` must hold `4 * pixels` bytes and `tensor` `3 * pixels` floats.
#[no_mangle]
pub unsafe extern "C" fn photo_to_tensor(photo: *const u8, pixels: usize, tensor: *mut f32) {
    to_tensor(
        std::slice::from_raw_parts(photo, 4 * pixels),
        std::slice::from_raw_parts_mut(tensor, 3 * pixels),
    );
}

/// # Safety
/// `tensor` must hold `3 * pixels` floats and `picture` `4 * pixels` bytes.
#[no_mangle]
pub unsafe extern "C" fn tensor_to_picture(tensor: *const f32, pixels: usize, picture: *mut u8) {
    to_picture(
        std::slice::from_raw_parts(tensor, 3 * pixels),
        std::slice::from_raw_parts_mut(picture, 4 * pixels),
    );
}

fn to_tensor(photo: &[u8], tensor: &mut [f32]) {
    let pixels = photo.len() / 4;
    let (red, rest) = tensor.split_at_mut(pixels);
    let (green, blue) = rest.split_at_mut(pixels);
    for (i, rgba) in photo.chunks_exact(4).enumerate() {
        red[i] = f32::from(rgba[0]);
        green[i] = f32::from(rgba[1]);
        blue[i] = f32::from(rgba[2]);
    }
}

/// Models overshoot 0 to 255 on strong strokes; `as u8` clamps those instead of wrapping.
fn to_picture(tensor: &[f32], picture: &mut [u8]) {
    let pixels = picture.len() / 4;
    let (red, rest) = tensor.split_at(pixels);
    let (green, blue) = rest.split_at(pixels);
    for (i, rgba) in picture.chunks_exact_mut(4).enumerate() {
        rgba[0] = (red[i] + 0.5) as u8;
        rgba[1] = (green[i] + 0.5) as u8;
        rgba[2] = (blue[i] + 0.5) as u8;
        rgba[3] = 255;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_photo_survives_the_round_trip() {
        let photo = [255, 0, 10, 255, 1, 2, 3, 255];
        let mut tensor = [0.0; 6];
        to_tensor(&photo, &mut tensor);
        assert_eq!(tensor, [255.0, 1.0, 0.0, 2.0, 10.0, 3.0]);

        let mut picture = [0; 8];
        to_picture(&tensor, &mut picture);
        assert_eq!(picture, photo);
    }

    #[test]
    fn strokes_outside_the_range_are_clamped() {
        let mut picture = [0; 4];
        to_picture(&[-212.0, 474.0, 99.6], &mut picture);
        assert_eq!(picture, [0, 255, 100, 255]);
    }
}
