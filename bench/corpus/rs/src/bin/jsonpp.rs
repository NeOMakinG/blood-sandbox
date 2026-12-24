use std::io::Read;
fn main(){let mut s=String::new();std::io::stdin().read_to_string(&mut s).unwrap();
 match serde_json::from_str::<serde_json::Value>(&s){Ok(v)=>println!("{}",serde_json::to_string_pretty(&v).unwrap()),Err(e)=>{eprintln!("error: {e}");std::process::exit(1)}}}
