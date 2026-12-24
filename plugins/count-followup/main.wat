(module
  (func (export "compute") (param $counted f64) (param $book f64) (result f64)
    (f64.sub (local.get $counted) (local.get $book))))
