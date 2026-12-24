(module
  (func (export "compute") (param $inbound f64) (param $outbound f64) (result f64)
    (f64.sub (local.get $inbound) (local.get $outbound))))
