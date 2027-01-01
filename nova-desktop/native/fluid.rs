#![no_std]

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! { core::arch::wasm32::unreachable() }

const LIMIT: usize = 8192;
static mut FRAME: [f32; LIMIT * 2] = [0.; LIMIT * 2];

#[no_mangle]
pub fn frame() -> *mut f32 { (&raw mut FRAME).cast() }

// Single-threaded renderer writes positions and previous positions consecutively.
#[no_mangle]
pub fn velocities(n: usize, dt: f64) -> bool {
    if n > LIMIT || !dt.is_finite() || dt <= 0. { return false; }
    unsafe {
        for i in 0..n {
            let delta = FRAME[i] as f64 - FRAME[n + i] as f64;
            FRAME[i] = (delta / dt).clamp(-3.5, 3.5) as f32;
        }
    }
    true
}

#[no_mangle]
pub fn energy(n: usize) -> f64 {
    if n > LIMIT { return f64::NAN; }
    let mut sum = 0.;
    for i in 0..n {
        let sample = unsafe { FRAME[i] } as f64;
        sum += sample * sample;
    }
    sum
}
