(module
  (func (export "compute") (param $cost f64) (param $missing f64) (result f64)
    (select (f64.const 1) (f64.const 0) (i32.or (f64.le (local.get $cost) (f64.const 0)) (f64.ne (local.get $missing) (f64.const 0))))))
