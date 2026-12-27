/* Selection logic for the scoped ITAM reference payload. PINs are identifiers:
   preserve leading zeroes and never match an employee by name. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PMSelection = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const key = value => String(value ?? '').trim().toLocaleUpperCase('en-US');
  const text = value => String(value ?? '').trim();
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

  function devicesForEmployee(devices, employee) {
    const pin = key(employee?.PIN);
    return pin ? devices.filter(d => key(d.Current_User_PIN) === pin) : [];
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
