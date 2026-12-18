(module (memory (export "m") 1)
 ;; q: query descriptors, r: reference descriptors (32 bytes each), g: end index of each value group; out per query: best d, best index, best d of another group
 (func (export "match") (param $q i32) (param $nq i32) (param $r i32) (param $g i32) (param $ng i32) (param $out i32)
  (local $i i32) (local $k i32) (local $j i32) (local $end i32) (local $p i32) (local $d i32) (local $gb i32) (local $gi i32) (local $b i32) (local $bi i32) (local $s i32) (local $a v128) (local $c v128)
  (loop $Q (if (i32.lt_u (local.get $i) (local.get $nq)) (then
   (local.set $a (v128.load (local.get $q))) (local.set $c (v128.load offset=16 (local.get $q)))
   (local.set $b (i32.const 999)) (local.set $s (i32.const 999)) (local.set $bi (i32.const -1)) (local.set $k (i32.const 0)) (local.set $j (i32.const 0)) (local.set $p (local.get $r))
   (loop $G (if (i32.lt_u (local.get $k) (local.get $ng)) (then
     (local.set $end (i32.load (i32.add (local.get $g) (i32.shl (local.get $k) (i32.const 2))))) (local.set $gb (i32.const 999))
     (loop $R (if (i32.lt_u (local.get $j) (local.get $end)) (then
       (local.set $d (i32x4.extract_lane 0 (call $sum (i32x4.extadd_pairwise_i16x8_u (i16x8.extadd_pairwise_i8x16_u (i8x16.add (i8x16.popcnt (v128.xor (local.get $a) (v128.load (local.get $p)))) (i8x16.popcnt (v128.xor (local.get $c) (v128.load offset=16 (local.get $p)))))))))) 
       (if (i32.lt_u (local.get $d) (local.get $gb)) (then (local.set $gb (local.get $d)) (local.set $gi (local.get $j))))
       (local.set $j (i32.add (local.get $j) (i32.const 1))) (local.set $p (i32.add (local.get $p) (i32.const 32))) (br $R))))
     (if (i32.lt_u (local.get $gb) (local.get $b)) (then (local.set $s (local.get $b)) (local.set $b (local.get $gb)) (local.set $bi (local.get $gi)))
       (else (if (i32.lt_u (local.get $gb) (local.get $s)) (then (local.set $s (local.get $gb))))))
     (local.set $k (i32.add (local.get $k) (i32.const 1))) (br $G))))
   (i32.store (local.get $out) (local.get $b)) (i32.store offset=4 (local.get $out) (local.get $bi)) (i32.store offset=8 (local.get $out) (local.get $s))
   (local.set $out (i32.add (local.get $out) (i32.const 12))) (local.set $q (i32.add (local.get $q) (i32.const 32))) (local.set $i (i32.add (local.get $i) (i32.const 1))) (br $Q)))))
 (func $sum (param $v v128) (result v128) (local $t v128)
  (local.set $t (i32x4.add (local.get $v) (i8x16.shuffle 8 9 10 11 12 13 14 15 0 1 2 3 4 5 6 7 (local.get $v) (local.get $v))))
  (i32x4.add (local.get $t) (i8x16.shuffle 4 5 6 7 0 1 2 3 12 13 14 15 8 9 10 11 (local.get $t) (local.get $t)))))
