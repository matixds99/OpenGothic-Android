#include "typenames.h"

#include <algorithm>
#include <stdexcept>
#include <vector>

namespace {

struct Unknown {};

/// The part of the decorated names of Visual C++ that the types of functions, classes and numbers need
class Reader {
  public:
    explicit Reader(const std::string& s):s(s) {}

    std::string type() {
      const char c = next();
      switch(c) {
        case 'C': return "signed char";
        case 'D': return "char";
        case 'E': return "unsigned char";
        case 'F': return "short";
        case 'G': return "unsigned short";
        case 'H': return "int";
        case 'I': return "unsigned int";
        case 'J': return "long";
        case 'K': return "unsigned long";
        case 'M': return "float";
        case 'N': return "double";
        case 'O': return "long double";
        case 'X': return "void";
        case 'T': return "union " +name();
        case 'U': return "struct "+name();
        case 'V': return "class " +name();
        case 'W': next(); return "enum "+name();
        case 'P': return pointer("*");
        case 'Q': return pointer("* const");
        case 'A': return pointer("&");
        case '?': {                                        // a class that is returned: ?A, ?B is const
          const char q = next();
          const auto t = type();
          return q=='B' ? t+" const" : t;
          }
        case '_':
          switch(next()) {
            case 'N': return "bool";
            case 'J': return "__int64";
            case 'K': return "unsigned __int64";
            case 'W': return "wchar_t";
            }
          throw Unknown();
        }
      throw Unknown();
      }

    bool atEnd() const { return at>=s.size(); }

  private:
    const std::string&       s;
    size_t                   at = 0;
    int                      depth = 0;
    std::vector<std::string> names, params;

    char next() {
      if(at>=s.size())
        throw Unknown();
      return s[at++];
      }
    char peek() const { return at<s.size() ? s[at] : 0; }

    std::string part() {
      if(peek()>='0' && peek()<='9') {
        const size_t i = size_t(next()-'0');
        if(i>=names.size())
          throw Unknown();
        return names[i];
        }
      if(peek()=='?') {
        if(s.compare(at,2,"?$")!=0)
          throw Unknown();
        at += 2;
        // a template has its own numbers for the names and the types
        auto n = std::move(names), p = std::move(params);
        names.clear(); params.clear();
        std::string r = part()+"<";
        for(bool first=true; peek()!='@'; first=false) {
          if(!first)
            r += ",";
          if(s.compare(at,2,"$0")==0) {                    // a number: 0..9 are 1..10, else A..P until @
            at += 2;
            const bool neg = peek()=='?';
            if(neg) ++at;
            unsigned long long v = 0;
            if(peek()>='0' && peek()<='9')
              v = (unsigned long long)(next()-'0')+1;
            else {
              for(char c=next(); c!='@'; c=next()) {
                if(c<'A' || c>'P')
                  throw Unknown();
                v = v*16+(unsigned long long)(c-'A');
                }
              }
            r += (neg ? "-" : "")+std::to_string(v);
            }
          else
            r += type();
          }
        ++at;
        r += r.back()=='>' ? " >" : ">";
        names = std::move(n); params = std::move(p);
        remember(names,r);
        return r;
        }
      std::string r;
      for(char c=next(); c!='@'; c=next())
        r += c;
      remember(names,r);
      return r;
      }

    static void remember(std::vector<std::string>& v, const std::string& n) {
      if(v.size()<10 && std::find(v.begin(),v.end(),n)==v.end())
        v.push_back(n);
      }

    std::string name() {
      std::string r = part();
      while(peek()!='@')
        r = part()+"::"+r;
      ++at;
      return r;
      }

    std::string convention() {
      switch(next()) {
        case 'A': return "__cdecl";
        case 'E': return "__thiscall";
        case 'G': return "__stdcall";
        case 'I': return "__fastcall";
        }
      throw Unknown();
      }

    std::string arguments() {
      if(peek()=='X') {
        ++at;
        if(next()!='Z') throw Unknown();
        return "(void)";
        }
      std::string r = "(";
      for(bool first=true;; first=false) {
        if(peek()=='@') { ++at; break; }
        if(peek()=='Z') { ++at; r += first ? "..." : ",..."; break; }
        if(!first)
          r += ",";
        if(peek()>='0' && peek()<='9') {
          const size_t i = size_t(next()-'0');
          if(i>=params.size())
            throw Unknown();
          r += params[i];
          continue;
          }
        const size_t b = at;
        const auto   t = type();
        if(at-b>1 && params.size()<10)
          params.push_back(t);
        r += t;
        }
      if(next()!='Z') throw Unknown();                     // throw(...)
      return r+")";
      }

    std::string pointer(const std::string& mark) {
      if(++depth>32)
        throw Unknown();
      std::string r;
      const char  q = next();
      if(q=='6') {
        const auto c = convention();
        const auto t = type();
        r = t+" ("+c+mark+")"+arguments();
        }
      else if(q=='8') {
        const auto n = name();
        const char k = next();
        const auto c = convention();
        const auto t = type();
        r = t+" ("+c+" "+n+"::"+mark+")"+arguments();
        if(k=='B')
          r += "const ";
        }
      else if(q=='A' || q=='B')
        r = type()+(q=='B' ? " const " : " ")+mark;
      else
        throw Unknown();
      --depth;
      return r;
      }
  };

}

std::string Union::typeName(const std::string& decorated) {
  const std::string s = !decorated.empty() && decorated[0]=='.' ? decorated.substr(1) : decorated;
  try {
    Reader r(s);
    auto   n = r.type();
    if(r.atEnd())
      return n;
    }
  catch(const Unknown&) {
    }
  return decorated;
  }
