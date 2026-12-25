#include "modsave.h"

#include <Tempest/Application>

#include "serialize.h"

ModSave& ModSave::inst() {
  static ModSave s;
  return s;
  }

bool ModSave::get(const std::string& mod, const std::string& key, std::string& out) const {
  std::lock_guard<std::mutex> guard(sync);
  auto m = data.find(mod);
  if(m==data.end())
    return false;
  auto v = m->second.find(key);
  if(v==m->second.end())
    return false;
  out = v->second;
  return true;
  }

bool ModSave::set(const std::string& mod, const std::string& key, std::string value) {
  std::lock_guard<std::mutex> guard(sync);
  auto&  m    = data[mod];
  size_t size = key.size()+value.size();
  for(auto& i:m)
    if(i.first!=key)
      size += i.first.size()+i.second.size();
  if(size>MaxSize)
    return false;
  m[key] = std::move(value);
  return true;
  }

void ModSave::erase(const std::string& mod, const std::string& key) {
  std::lock_guard<std::mutex> guard(sync);
  auto m = data.find(mod);
  if(m!=data.end())
    m->second.erase(key);
  }

void ModSave::clear(bool isLoaded) {
  std::lock_guard<std::mutex> guard(sync);
  loaded = isLoaded;
  ++games;
  data.clear();
  touched = Tempest::Application::tickCount();
  }

void ModSave::save(Serialize& fout) const {
  std::lock_guard<std::mutex> guard(sync);
  uint32_t n = 0;
  for(auto& m:data)
    n += uint32_t(m.second.size());
  fout.write(uint32_t(1),n);
  for(auto& m:data)
    for(auto& i:m.second)
      fout.write(m.first,i.first,i.second);
  }

void ModSave::load(Serialize& fin) {
  std::lock_guard<std::mutex> guard(sync);
  uint32_t ver = 0, n = 0;
  fin.read(ver,n);
  data.clear();
  for(uint32_t i=0; i<n; ++i) {
    std::string mod, key, value;
    fin.read(mod,key,value);
    data[mod][key] = std::move(value);
    }
  }

void ModSave::touch() {
  std::lock_guard<std::mutex> guard(sync);
  touched = Tempest::Application::tickCount();
  }

uint64_t ModSave::age() const {
  std::lock_guard<std::mutex> guard(sync);
  const uint64_t now = Tempest::Application::tickCount();
  return now>touched ? now-touched : 0;
  }
