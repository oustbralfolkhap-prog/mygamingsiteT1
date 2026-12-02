// Hardcoded Daily Spin Wheel prize catalog. This used to be an admin-editable
// DB collection (WheelSegment) -- it's now a fixed constant so the wheel page
// never has to wait on a fetch for its segment data, and so staff can no
// longer change the real-money odds. The order here is load-bearing: a spin's
// response returns a `segmentIndex` into this exact array, and the frontend
// keeps an identical copy (frontend/src/views/user/SpinView.vue) purely for
// instant rendering -- if you ever change this list, update that copy too so
// the indexes still line up with the right label/color.
const SPIN_SEGMENTS = [
  { label: '$1 Free Play', value: 1, type: 'freeplay', color: '#2A203D', probability: 20 },
  { label: '$2 Free Play', value: 2, type: 'freeplay', color: '#38342b', probability: 20 },
  { label: '$3 Free Play', value: 3, type: 'freeplay', color: '#D4AF37', probability: 15 },
  { label: '$2 Free Play', value: 2, type: 'freeplay', color: '#38342b', probability: 15 },
  { label: '$5 Free Play', value: 5, type: 'freeplay', color: '#5D03CA', probability: 10 },
  { label: '$2 Free Play', value: 2, type: 'freeplay', color: '#38342b', probability: 10 },
  { label: '$10 Mega Win', value: 10, type: 'freeplay', color: '#B8860B', probability: 5 },
  { label: '$2 Free Play', value: 2, type: 'freeplay', color: '#38342b', probability: 5 }
];

module.exports = { SPIN_SEGMENTS };
