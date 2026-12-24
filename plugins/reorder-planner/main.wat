(module
  (func (export "compute") (param $target f64) (param $stock f64) (result f64)
    (f64.max (f64.const 0) (f64.sub (local.get $target) (local.get $stock)))))
