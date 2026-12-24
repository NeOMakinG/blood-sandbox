use std::io::Read;
fn main(){let mut s=String::new();std::io::stdin().read_to_string(&mut s).unwrap();
 let p=pulldown_cmark::Parser::new_ext(&s,pulldown_cmark::Options::ENABLE_TABLES|pulldown_cmark::Options::ENABLE_STRIKETHROUGH);
 let mut o=String::new();pulldown_cmark::html::push_html(&mut o,p);print!("{o}");}
