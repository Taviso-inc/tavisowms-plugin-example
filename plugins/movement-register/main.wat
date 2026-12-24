(module
  (func (export "compute") (param $quantity f64) (param $direction f64) (result f64)
    (f64.mul (f64.abs (local.get $quantity)) (local.get $direction))))
