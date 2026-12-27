/* PINs are identifiers: preserve leading zeroes. Name-only matches are
   presented for officer verification, never silently treated as confirmed. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PMSelection = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const key = value => String(value ?? '').trim().toLocaleUpperCase('en-US');
  const text = value => String(value ?? '').trim();
  const pinKey = value => key(value).replace(/^(\d+)\.0+$/, '$1');
  const nameKey = value => key(value).replace(/\s+/g, ' ');
  const active = value => !['NO', 'FALSE', '0', 'INACTIVE', 'DISABLED'].includes(key(value));

  function regionKeys(regions, selected) {
    const chosen = key(selected);
    if (!chosen) return new Set();
    const keys = new Set([chosen]);
    for (const r of regions) {
      if (key(r.Region_Code) === chosen || key(r.Region_Name) === chosen) {
        if (key(r.Region_Code)) keys.add(key(r.Region_Code));
        if (key(r.Region_Name)) keys.add(key(r.Region_Name));
      }
    }
    return keys;
  }

  function branchesFor(regions, branches, selectedRegion, employees = []) {
    const regionsAllowed = regionKeys(regions, selectedRegion);
    const known = branches.filter(b => regionsAllowed.has(key(b.Region)));
    const result = known.filter(b => active(b.Is_Active));
    const seen = new Set(known.flatMap(b => [key(b.Branch_Code), key(b.Branch_Name)]).filter(Boolean));
    for (const employee of employees) {
      const branch = text(employee.Branch_Office), branchKey = key(branch);
      if (!branchKey || seen.has(branchKey) || !active(employee.Is_Active) || !regionsAllowed.has(key(employee.Region))) continue;
      seen.add(branchKey);
      result.push({Region: text(employee.Region), Branch_Code: '', Branch_Name: branch, Is_Active: 'Yes'});
    }
    return result;
  }

  function employeesFor(regions, branches, employees, selectedRegion, selectedBranch) {
    const regionsAllowed = regionKeys(regions, selectedRegion), branchKey = key(selectedBranch);
    if (!branchKey || !regionsAllowed.size) return [];
    const allowedBranches = branchesFor(regions, branches, selectedRegion, employees);
    const selected = allowedBranches.filter(b => [key(b.Branch_Code), key(b.Branch_Name)].includes(branchKey));
    if (!selected.length) return [];
    const branchKeys = new Set(selected.flatMap(b => [key(b.Branch_Code), key(b.Branch_Name)]).filter(Boolean));
    return employees.filter(e => active(e.Is_Active) && text(e.PIN) &&
      regionsAllowed.has(key(e.Region)) && branchKeys.has(key(e.Branch_Office)));
  }

  function devicesForEmployee(devices, employee, employees = [], regions = [], branches = []) {
    const pin = pinKey(employee?.PIN), name = nameKey(employee?.Full_Name);
    if (!pin) return [];
    const names = employees.filter(e => active(e.Is_Active) && name && nameKey(e.Full_Name) === name);
    const unambiguousName = names.length > 0 && new Set(names.map(e => pinKey(e.PIN))).size === 1 && pinKey(names[0].PIN) === pin;
    const employeeRegions = regionKeys(regions, employee?.Region);
    const branch = key(employee?.Branch_Office);
    const branchKeys = new Set([branch]);
    for (const b of branchesFor(regions, branches, employee?.Region, employees)) {
      if ([key(b.Branch_Code),key(b.Branch_Name)].includes(branch)) {
        branchKeys.add(key(b.Branch_Code)); branchKeys.add(key(b.Branch_Name));
      }
    }
    return devices.flatMap(d => {
      const devicePin=pinKey(d.Current_User_PIN);
      if (devicePin === pin) return [{...d,pmMatch:'pin'}];
      // A different recorded PIN is a conflict, not an invitation to guess.
      if (!['','N/A','NA','-'].includes(devicePin) || !unambiguousName || nameKey(d.Current_User)!==name) return [];
      if (!employeeRegions.has(key(d.Region)) || !branch || !branchKeys.has(key(d.Branch_Office))) return [];
      return [{...d,pmMatch:'name'}];
    });
  }

  function unassignedDevices(devices, regions, region, branch, search) {
    const q = key(search), allowedRegions = regionKeys(regions, region), branchKey = key(branch);
    if (!q || !branchKey || !allowedRegions.size) return [];
    return devices.filter(d => allowedRegions.has(key(d.Region)) && key(d.Branch_Office) === branchKey &&
      !text(d.Current_User_PIN) && ['', 'N/A'].includes(key(d.Current_User)) &&
      [d.Serial_Number, d.Property_Num].some(v => key(v).includes(q)));
  }

  function searchEmployees(employees, search) {
    const q = key(search);
    return employees.filter(e => !q || key(e.Full_Name).includes(q) || key(e.PIN).includes(q));
  }

  return { branchesFor, employeesFor, devicesForEmployee, unassignedDevices, searchEmployees };
});
